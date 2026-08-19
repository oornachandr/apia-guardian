import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const eventSchema = z.object({
  endpoint: z.string().min(1).max(300),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
  statusCode: z.number().int().min(100).max(599),
  responseTimeMs: z.number().int().min(0).max(120_000),
  ip: z.string().min(3).max(64),
  geo: z.string().max(80).nullish(),
  userAgent: z.string().max(300).nullish(),
  subject: z.string().max(160).nullish(),
  tokenId: z.string().max(120).nullish(),
  tokenValid: z.boolean().nullish(),
  requestBody: z.string().max(4000).nullish(),
});

const scenarioSchema = z.object({
  scenario: z.enum([
    "normal-traffic",
    "rate-limit-flood",
    "credential-stuffing",
    "token-replay",
    "sql-injection",
    "latency-anomaly",
  ]),
});

/** Single hand-crafted event from the Security Test Lab — same pipeline as external traffic. */
export const ingestTestEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => eventSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Forbidden: analyst or admin role required");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { processEvent } = await import("./detection.server");
    const result = await processEvent(supabaseAdmin, { ...data, source: "test-lab" });

    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId,
      actor_email: String(context.claims?.["email"] ?? ""),
      action: "test-lab.event",
      target: data.endpoint,
      details: { verdict: result.verdict, score: result.score },
    });
    return result;
  });

/** Multi-event attack scenario. Every event goes through the real detection pipeline. */
export const runScenario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => scenarioSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Forbidden: analyst or admin role required");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { processEvent } = await import("./detection.server");
    const { buildScenario } = await import("./scenarios.server");

    const actor = String(context.claims?.["email"] ?? "test-lab");
    const events = buildScenario(data.scenario, actor);

    let suspicious = 0;
    let alerts = 0;
    let blocks = 0;
    for (const event of events) {
      const result = await processEvent(supabaseAdmin, event);
      if (result.verdict === "suspicious") suspicious += 1;
      if (result.alertId) alerts += 1;
      if (result.blocked) blocks += 1;
    }

    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId,
      actor_email: actor,
      action: "test-lab.scenario",
      target: data.scenario,
      details: { events: events.length, suspicious, alerts, blocks },
    });

    return { scenario: data.scenario, processed: events.length, suspicious, alerts, blocks };
  });

/** Admin-only: the key external clients use on POST /api/public/ingest. */
export const getIngestKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden: admin role required");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("ingest_keys")
      .select("key,label,events_received")
      .eq("active", true)
      .limit(1)
      .maybeSingle();
    if (existing) return existing;

    const key = `sk_ingest_${crypto.randomUUID().replace(/-/g, "")}`;
    const { data: created, error } = await supabaseAdmin
      .from("ingest_keys")
      .insert({ key, label: "primary", created_by: context.userId })
      .select("key,label,events_received")
      .single();
    if (error) throw new Error(error.message);
    return created;
  });
