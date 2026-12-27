/**
 * Every mutating operation in the console. Each one authenticates the caller
 * through the Supabase bearer token, verifies the caller's database-backed
 * role, performs the write, and appends an audit-log entry.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const alertSchema = z.object({
  alertId: z.string().uuid(),
  status: z.enum(["open", "acknowledged", "resolved"]),
  note: z.string().trim().max(500).optional(),
});

const blockSchema = z.object({
  ip: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[0-9a-fA-F.:]+$/, "Enter a valid IPv4/IPv6 address"),
  reason: z.string().trim().min(3).max(200),
  minutes: z.number().int().min(1).max(60 * 24 * 365).optional(),
  permanent: z.boolean().default(false),
});

const unblockSchema = z.object({ id: z.string().uuid() });

const policySchema = z.object({
  id: z.string().uuid().optional(),
  scope: z.string().trim().min(2).max(80),
  perMinute: z.number().int().min(1).max(1_000_000),
  perHour: z.number().int().min(1).max(10_000_000),
  perDay: z.number().int().min(1).max(100_000_000),
  action: z.enum(["block", "throttle", "alert"]),
  blockMinutes: z.number().int().min(1).max(10_080),
  enabled: z.boolean(),
});

const settingsSchema = z.object({
  mode: z.enum(["rule-based", "external-ml", "isolation-forest"]),
  scoreThreshold: z.number().min(0.05).max(0.99),
  contamination: z.number().min(0.001).max(0.5),
  windowMinutes: z.number().int().min(1).max(120),
  externalServiceUrl: z.string().trim().url().max(300).nullish(),
  notes: z.string().trim().max(500).nullish(),
});

const roleSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["admin", "analyst", "user"]),
});

const tokenSchema = z.object({
  id: z.string().uuid(),
  state: z.enum(["active", "expired", "revoked", "blacklisted"]),
});

async function assertStaff(context: { supabase: any; userId: string }) {
  const { data } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
  if (!data) throw new Error("Forbidden: analyst or admin role required");
}

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Forbidden: admin role required");
}

async function audit(
  actorId: string,
  actorEmail: string,
  action: string,
  target: string,
  details: Record<string, unknown>,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("audit_logs").insert({
    actor_id: actorId,
    actor_email: actorEmail,
    action,
    target,
    details: JSON.parse(JSON.stringify(details)),
  });
}

const emailOf = (claims: Record<string, unknown> | undefined) => String(claims?.["email"] ?? "unknown");

export const updateAlertStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => alertSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const patch: Record<string, unknown> = { status: data.status };
    if (data.note) patch["resolution_note"] = data.note;
    if (data.status === "acknowledged") patch["acknowledged_by"] = context.userId;
    if (data.status === "resolved") patch["resolved_by"] = context.userId;

    const { error } = await context.supabase
      .from("alerts")
      .update(patch as never)
      .eq("id", data.alertId);
    if (error) throw new Error(error.message);

    await audit(context.userId, emailOf(context.claims), `alert.${data.status}`, data.alertId, {
      note: data.note ?? null,
    });
    return { ok: true };
  });

export const blockIp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => blockSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const expiresAt = data.permanent
      ? null
      : new Date(Date.now() + (data.minutes ?? 60) * 60_000).toISOString();

    const { data: existing } = await context.supabase
      .from("blocked_ips")
      .select("id,hits")
      .eq("ip", data.ip)
      .order("blocked_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      const { error } = await context.supabase
        .from("blocked_ips")
        .update({
          active: true,
          reason: data.reason,
          permanent: data.permanent,
          expires_at: expiresAt,
          blocked_at: new Date().toISOString(),
          hits: (existing.hits ?? 0) + 1,
        })
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await context.supabase.from("blocked_ips").insert({
        ip: data.ip,
        reason: data.reason,
        permanent: data.permanent,
        expires_at: expiresAt,
        active: true,
        source: "manual",
        created_by: context.userId,
        hits: 1,
      });
      if (error) throw new Error(error.message);
    }

    await audit(context.userId, emailOf(context.claims), "ip.blocked", data.ip, {
      reason: data.reason,
      permanent: data.permanent,
      expires_at: expiresAt,
    });
    return { ok: true, expiresAt };
  });

export const unblockIp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => unblockSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const { data: row, error } = await context.supabase
      .from("blocked_ips")
      .update({ active: false, permanent: false, expires_at: new Date().toISOString() })
      .eq("id", data.id)
      .select("ip")
      .maybeSingle();
    if (error) throw new Error(error.message);
    await audit(context.userId, emailOf(context.claims), "ip.unblocked", row?.ip ?? data.id, {});
    return { ok: true };
  });

export const savePolicy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => policySchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const payload = {
      scope: data.scope,
      per_minute: data.perMinute,
      per_hour: data.perHour,
      per_day: data.perDay,
      action: data.action,
      block_minutes: data.blockMinutes,
      enabled: data.enabled,
    };
    if (data.id) {
      const { error } = await context.supabase.from("rate_limit_policies").update(payload).eq("id", data.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await context.supabase.from("rate_limit_policies").insert(payload);
      if (error) throw new Error(error.message);
    }
    await audit(context.userId, emailOf(context.claims), "policy.saved", data.scope, payload);
    return { ok: true };
  });

export const saveDetectionSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => settingsSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const payload = {
      mode: data.mode,
      score_threshold: data.scoreThreshold,
      contamination: data.contamination,
      window_minutes: data.windowMinutes,
      external_service_url: data.externalServiceUrl ?? null,
      notes: data.notes ?? null,
    };
    const { error } = await context.supabase.from("detection_settings").update(payload).eq("id", "default");
    if (error) throw new Error(error.message);
    await audit(context.userId, emailOf(context.claims), "detection.settings", "default", payload);
    return { ok: true };
  });

export const setTokenState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => tokenSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const { data: row, error } = await context.supabase
      .from("api_tokens")
      .update({ state: data.state })
      .eq("id", data.id)
      .select("token_id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    await audit(context.userId, emailOf(context.claims), `token.${data.state}`, row?.token_id ?? data.id, {});
    return { ok: true };
  });

export const setUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => roleSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) throw new Error("You cannot change your own role");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    const { error } = await supabaseAdmin.from("user_roles").insert({ user_id: data.userId, role: data.role });
    if (error) throw new Error(error.message);

    await audit(context.userId, emailOf(context.claims), "role.assigned", data.userId, { role: data.role });
    return { ok: true };
  });

/** Admin-only: read (or lazily create) the ingest key external clients must send. */
export const getIngestKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("ingest_keys")
      .select("key,label,events_received,last_used_at")
      .eq("active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (existing) return existing;

    const key = `sk_ingest_${crypto.randomUUID().replace(/-/g, "")}`;
    const { data: created, error } = await supabaseAdmin
      .from("ingest_keys")
      .insert({ key, label: "primary", created_by: context.userId })
      .select("key,label,events_received,last_used_at")
      .single();
    if (error) throw new Error(error.message);
    return created;
  });

export const rotateIngestKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("ingest_keys").update({ active: false }).eq("active", true);
    const key = `sk_ingest_${crypto.randomUUID().replace(/-/g, "")}`;
    const { data: created, error } = await supabaseAdmin
      .from("ingest_keys")
      .insert({ key, label: "primary", created_by: context.userId })
      .select("key,label,events_received,last_used_at")
      .single();
    if (error) throw new Error(error.message);
    await audit(context.userId, emailOf(context.claims), "ingest-key.rotated", created.label, {});
    return created;
  });
