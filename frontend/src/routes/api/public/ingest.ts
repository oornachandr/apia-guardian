/**
 * Public monitoring ingestion endpoint.
 *
 * External API clients / middlewares POST their request telemetry here with an
 * ingest key. Every accepted event runs through the exact same server-side
 * detection pipeline used by the in-app Security Test Lab, and the resulting
 * rows (request, threat, alert, block, log) are pushed to connected dashboards
 * by Supabase Realtime.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const eventSchema = z.object({
  endpoint: z.string().trim().min(1).max(300),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]),
  statusCode: z.number().int().min(100).max(599),
  responseTimeMs: z.number().int().min(0).max(120_000),
  ip: z.string().trim().min(3).max(64),
  geo: z.string().trim().max(80).nullish(),
  userAgent: z.string().max(300).nullish(),
  subject: z.string().max(160).nullish(),
  tokenId: z.string().max(120).nullish(),
  tokenValid: z.boolean().nullish(),
  requestBody: z.string().max(4000).nullish(),
  headers: z.record(z.string(), z.string()).nullish(),
});

const payloadSchema = z.union([
  eventSchema,
  z.object({ events: z.array(eventSchema).min(1).max(50) }),
]);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, x-ingest-key, authorization",
} as const;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...CORS },
  });

/** Never persist raw credentials — keep a short list of safe headers only. */
const SAFE_HEADERS = new Set(["accept", "content-type", "user-agent", "x-forwarded-for", "origin", "referer"]);

function redact(headers: Record<string, string> | null | undefined) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers ?? {})) {
    const key = k.toLowerCase();
    out[key] = SAFE_HEADERS.has(key) ? v.slice(0, 200) : "[redacted]";
  }
  return out;
}

export const Route = createFileRoute("/api/public/ingest")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const key =
          request.headers.get("x-ingest-key") ??
          request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
          "";
        if (!key) return json({ error: "Missing x-ingest-key header" }, 401);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: keyRow, error: keyError } = await supabaseAdmin
          .from("ingest_keys")
          .select("id,events_received")
          .eq("key", key)
          .eq("active", true)
          .maybeSingle();
        if (keyError) {
          console.error("[ingest] key lookup failed", keyError);
          return json({ error: "Ingestion temporarily unavailable" }, 500);
        }
        if (!keyRow) return json({ error: "Invalid or inactive ingest key" }, 401);

        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          return json({ error: "Body must be valid JSON" }, 400);
        }

        const parsed = payloadSchema.safeParse(raw);
        if (!parsed.success) {
          return json({ error: "Validation failed", issues: parsed.error.issues }, 422);
        }

        const events = "events" in parsed.data ? parsed.data.events : [parsed.data];
        const { processEvent } = await import("@/lib/detection.server");

        const results = [];
        for (const event of events) {
          const result = await processEvent(supabaseAdmin, {
            ...event,
            geo: event.geo ?? null,
            userAgent: event.userAgent ?? null,
            subject: event.subject ?? null,
            tokenId: event.tokenId ?? null,
            tokenValid: event.tokenValid ?? null,
            requestBody: event.requestBody ?? null,
            headers: redact(event.headers),
            source: "external",
          });
          results.push({
            requestId: result.requestId,
            verdict: result.verdict,
            score: result.score,
            severity: result.severity,
            reasons: result.reasons,
            detector: "server-side rule + entropy ensemble",
            alertCreated: Boolean(result.alertId),
            blocked: result.blocked,
            denylisted: result.denylisted,
            blockedUntil: result.blockedUntil,
          });
        }

        await supabaseAdmin
          .from("ingest_keys")
          .update({
            events_received: (keyRow.events_received ?? 0) + events.length,
            last_used_at: new Date().toISOString(),
          })
          .eq("id", keyRow.id);

        return json({ accepted: events.length, results }, 202);
      },
    },
  },
});
