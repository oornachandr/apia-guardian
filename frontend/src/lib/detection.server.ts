/**
 * Server-side detection pipeline.
 *
 * Every monitored event — whether it arrives from an external client on
 * /api/public/ingest or from the in-app Security Test Lab — is processed by
 * `processEvent`. It persists the request, the detector output (threat row),
 * and any resulting alert / IP block. Because the writes land in Postgres,
 * Supabase Realtime pushes them to every connected dashboard.
 *
 * This file is server-only (`.server.ts`) and uses the service-role client.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { ML_FEATURES, scoreOne, toRow } from "./isolation-forest";
import { loadActiveModel } from "./ml.server";

export type Admin = SupabaseClient<Database>;
type Severity = Database["public"]["Enums"]["severity_level"];

export interface IngestEvent {
  endpoint: string;
  method: string;
  statusCode: number;
  responseTimeMs: number;
  ip: string;
  geo?: string | null | undefined;
  userAgent?: string | null | undefined;
  subject?: string | null | undefined;
  tokenId?: string | null | undefined;
  tokenValid?: boolean | null | undefined;
  requestBody?: string | null | undefined;
  headers?: Record<string, string> | undefined;
  /** Where the event came from: "external", "test-lab", … */
  source?: string | undefined;
}

export interface DetectionResult {
  requestId: string;
  threatId: string;
  verdict: "normal" | "suspicious";
  score: number;
  severity: Severity;
  reasons: string[];
  features: Record<string, number>;
  alertId: string | null;
  blocked: boolean;
  /** True when the source IP already had an unexpired block. */
  denylisted: boolean;
  blockedUntil: string | null;
}

const INJECTION = [
  /(\bunion\b[\s\S]*\bselect\b)/i,
  /(\bor\b\s+1\s*=\s*1)/i,
  /(--\s|;\s*drop\s+table)/i,
  /<script[\s>]/i,
  /(\$where|\$ne\s*:)/i,
  /(\.\.\/){2,}/,
];

const AUTOMATION = /(curl|python-requests|go-http-client|scrapy|nikto|sqlmap|nmap|httpclient)/i;

const SECRET_KEYS = "password|passwd|pwd|secret|token|access_token|refresh_token|api_key|cvv|card_number";

/** Masks credential values before a request body is stored. */
export function redactBody(body: string | null | undefined): string | null {
  if (!body) return null;
  return body
    .replace(new RegExp(`("(?:${SECRET_KEYS})"\\s*:\\s*)("(?:[^"\\\\]|\\\\.)*"|\\d+)`, "gi"), '$1"[redacted]"')
    .replace(new RegExp(`\\b(${SECRET_KEYS})=[^&\\s]*`, "gi"), "$1=[redacted]");
}

function entropy(values: number[]) {
  if (values.length === 0) return 0;
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let h = 0;
  for (const c of counts.values()) {
    const p = c / values.length;
    h -= p * Math.log2(p);
  }
  return Number(h.toFixed(3));
}

function severityFor(score: number): Severity {
  if (score >= 0.85) return "critical";
  if (score >= 0.7) return "high";
  if (score >= 0.5) return "medium";
  return "low";
}

function categoryFor(reasons: string[]): string {
  if (reasons.some((r) => r.startsWith("rate-limit"))) return "rate-limit";
  if (reasons.some((r) => r.includes("token"))) return "token-misuse";
  if (reasons.some((r) => r.includes("injection"))) return "injection";
  if (reasons.some((r) => r.includes("credential") || r.includes("login"))) return "auth";
  return "anomaly";
}

/** Weighted rule + z-score ensemble. Deterministic and fully server-side. */
export async function processEvent(admin: Admin, event: IngestEvent): Promise<DetectionResult> {
  const now = new Date();
  const minuteAgo = new Date(now.getTime() - 60_000).toISOString();
  const tenMinAgo = new Date(now.getTime() - 10 * 60_000).toISOString();
  const hourAgo = new Date(now.getTime() - 60 * 60_000).toISOString();

  const [recentIpRes, hourIpRes, tokenRes, policiesRes, settingsRes, blockedRes] = await Promise.all([
    admin
      .from("api_requests")
      .select("status_code,endpoint,response_time_ms,occurred_at")
      .eq("ip", event.ip)
      .gte("occurred_at", minuteAgo)
      .limit(1000),
    admin
      .from("api_requests")
      .select("id", { count: "exact", head: true })
      .eq("ip", event.ip)
      .gte("occurred_at", hourAgo),
    event.tokenId
      ? admin
          .from("api_requests")
          .select("ip,token_valid,status_code")
          .eq("token_id", event.tokenId)
          .gte("occurred_at", hourAgo)
          .limit(1000)
      : Promise.resolve({ data: [] as { ip: string; token_valid: boolean | null; status_code: number }[] }),
    admin.from("rate_limit_policies").select("*").eq("enabled", true),
    admin.from("detection_settings").select("*").eq("id", "default").maybeSingle(),
    admin
      .from("blocked_ips")
      .select("id,hits,expires_at,permanent")
      .eq("ip", event.ip)
      .eq("active", true)
      .limit(1)
      .maybeSingle(),
  ]);

  // An expired block must stop counting, and must free the unique "active IP" slot.
  let block = blockedRes.data;
  if (block && !block.permanent && block.expires_at && new Date(block.expires_at) <= now) {
    await admin.from("blocked_ips").update({ active: false }).eq("id", block.id);
    block = null;
  }

  const recent = recentIpRes.data ?? [];
  const tokenRows = (tokenRes.data ?? []) as { ip: string; token_valid: boolean | null; status_code: number }[];
  const policies = policiesRes.data ?? [];
  const settings = settingsRes.data;
  const threshold = Number(settings?.score_threshold ?? 0.65);

  const requestsPerMinute = recent.length + 1;
  const failedRequests = recent.filter((r) => r.status_code >= 400).length + (event.statusCode >= 400 ? 1 : 0);
  const responseTimes = [...recent.map((r) => r.response_time_ms), event.responseTimeMs];
  const avgResponseTime = Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length);
  const statusEntropy = entropy([...recent.map((r) => r.status_code), event.statusCode]);
  const distinctIpsPerToken = new Set([...tokenRows.map((r) => r.ip), event.ip]).size;
  const tokenFailures = tokenRows.filter((r) => r.token_valid === false).length + (event.tokenValid === false ? 1 : 0);
  const hourlyRequests = (hourIpRes.count ?? 0) + 1;

  const loginFailsRes = await admin
    .from("api_requests")
    .select("id", { count: "exact", head: true })
    .eq("ip", event.ip)
    .in("status_code", [401, 403])
    .ilike("endpoint", "%login%")
    .gte("occurred_at", tenMinAgo);
  const loginAttempts = (loginFailsRes.count ?? 0) + (event.statusCode === 401 && /login|auth/i.test(event.endpoint) ? 1 : 0);

  const ipPolicy = policies.find((p) => p.scope === "ip") ?? policies.find((p) => p.scope === "global");
  const tokenPolicy = policies.find((p) => p.scope === "token");
  const perMinute = ipPolicy?.per_minute ?? 90;
  const perHour = ipPolicy?.per_hour ?? 2000;

  const reasons: string[] = [];
  let score = 0;
  let rateLimitBreached = false;

  if (requestsPerMinute > perMinute) {
    reasons.push(`rate-limit-exceeded (${requestsPerMinute}/min > ${perMinute})`);
    score += 0.45;
    rateLimitBreached = true;
  } else if (requestsPerMinute > perMinute * 0.75) {
    reasons.push(`rate-limit-approaching (${requestsPerMinute}/min)`);
    score += 0.15;
  }
  if (hourlyRequests > perHour) {
    reasons.push(`hourly-quota-exceeded (${hourlyRequests}/h > ${perHour})`);
    score += 0.2;
    rateLimitBreached = true;
  }
  if (loginAttempts >= 5) {
    reasons.push(`credential-stuffing (${loginAttempts} failed logins/10min)`);
    score += 0.35;
  }
  if (event.tokenValid === false) {
    reasons.push("invalid-or-expired-token presented");
    score += 0.3;
  }
  if (tokenFailures >= 3) {
    reasons.push(`repeated-token-failures (${tokenFailures})`);
    score += 0.15;
  }
  if (event.tokenId && distinctIpsPerToken > 3) {
    reasons.push(`token-replay across ${distinctIpsPerToken} IPs`);
    score += 0.3;
  }
  if (tokenPolicy && event.tokenId && requestsPerMinute > tokenPolicy.per_minute) {
    reasons.push("token-rate-limit-exceeded");
    score += 0.1;
  }
  const payload = `${event.endpoint} ${event.requestBody ?? ""}`;
  if (INJECTION.some((re) => re.test(payload))) {
    reasons.push("injection-signature in request payload");
    score += 0.45;
  }
  const failureRatio = failedRequests / requestsPerMinute;
  if (requestsPerMinute >= 5 && failureRatio > 0.5) {
    reasons.push(`elevated-failure-rate (${Math.round(failureRatio * 100)}%)`);
    score += 0.2;
  }
  if (event.userAgent && AUTOMATION.test(event.userAgent)) {
    reasons.push("automation-signature in user agent");
    score += 0.1;
  }
  if (statusEntropy > 1.8) {
    reasons.push(`high status-code entropy (${statusEntropy})`);
    score += 0.1;
  }
  if (block) {
    reasons.push("source IP is already on the denylist");
    score += 0.25;
  }

  // Isolation Forest: add its weight when the trained model calls this window anomalous.
  // A model failure must not stop monitoring, so fall back to rules only.
  let detector = "rule-based";
  let mlScore: number | null = null;
  if (settings?.ml_enabled !== false) {
    try {
      const model = await loadActiveModel(admin);
      if (model) {
        const vector = {
          requests_per_minute: requestsPerMinute,
          failed_requests: failedRequests,
          avg_response_time: avgResponseTime,
          login_attempts: loginAttempts,
          status_code_entropy: statusEntropy,
          token_failures: tokenFailures,
          distinct_ips_per_token: distinctIpsPerToken,
        };
        mlScore = Number(scoreOne(model.forest, toRow(vector, [...ML_FEATURES])).toFixed(4));
        detector = "isolation-forest";
        if (mlScore >= model.cutoff) {
          reasons.push(`isolation-forest anomaly (${mlScore} >= ${model.cutoff})`);
          score += Number(settings?.ml_weight ?? 0.45);
        }
      }
    } catch (error) {
      console.error("[detection] model scoring failed, using rules only", error);
    }
  }

  score = Math.min(1, Number(score.toFixed(3)));
  const verdict: "normal" | "suspicious" = score >= threshold ? "suspicious" : "normal";
  const severity = severityFor(score);

  const features: Record<string, number> = {
    requests_per_minute: requestsPerMinute,
    failed_requests: failedRequests,
    avg_response_time: avgResponseTime,
    login_attempts: loginAttempts,
    status_code_entropy: statusEntropy,
    token_failures: tokenFailures,
    distinct_ips_per_token: distinctIpsPerToken,
    hourly_requests: hourlyRequests,
    ...(mlScore === null ? {} : { ml_score: mlScore }),
  };

  const { data: request, error: requestError } = await admin
    .from("api_requests")
    .insert({
      occurred_at: now.toISOString(),
      endpoint: event.endpoint,
      method: event.method,
      status_code: event.statusCode,
      response_time_ms: event.responseTimeMs,
      ip: event.ip,
      geo: event.geo ?? null,
      user_agent: event.userAgent ?? null,
      subject: event.subject ?? null,
      token_id: event.tokenId ?? null,
      token_valid: event.tokenValid ?? null,
      verdict,
      anomaly_score: score,
      detector,
      request_body: redactBody(event.requestBody),
      headers: event.headers ?? {},
      metadata: { source: event.source ?? "external", reasons },
    })
    .select("id")
    .single();
  if (requestError || !request) throw new Error(requestError?.message ?? "failed to persist request");

  const { data: threat, error: threatError } = await admin
    .from("threats")
    .insert({
      occurred_at: now.toISOString(),
      ip: event.ip,
      endpoint: event.endpoint,
      verdict,
      confidence: score,
      detector,
      is_ml: mlScore !== null,
      features,
      reasons,
    })
    .select("id")
    .single();
  if (threatError || !threat) throw new Error(threatError?.message ?? "failed to persist detection");

  let alertId: string | null = null;
  let blocked = false;
  let blockedUntil: string | null = null;

  if (verdict === "suspicious") {
    const category = categoryFor(reasons);
    const { data: alert } = await admin
      .from("alerts")
      .insert({
        occurred_at: now.toISOString(),
        title: `${category.replace("-", " ")} detected on ${event.endpoint}`,
        category,
        severity,
        source_ip: event.ip,
        endpoint: event.endpoint,
        status: "open",
        detail: reasons.join(" · ") || "anomalous request pattern",
        evidence: { features, score, method: event.method, status_code: event.statusCode },
      })
      .select("id")
      .single();
    alertId = alert?.id ?? null;

    await admin.from("security_logs").insert({
      occurred_at: now.toISOString(),
      channel: "detection",
      severity,
      actor: event.subject ?? "anonymous",
      ip: event.ip,
      message: `${verdict.toUpperCase()} ${event.method} ${event.endpoint} — score ${score}`,
      metadata: { reasons, features, source: event.source ?? "external" },
    });

    const blockAction = ipPolicy?.action ?? "block";
    if ((rateLimitBreached && blockAction === "block") || score >= 0.9) {
      const minutes = ipPolicy?.block_minutes ?? 60;
      blockedUntil = new Date(now.getTime() + minutes * 60_000).toISOString();
      if (block) {
        if (block.permanent) blockedUntil = null;
        await admin
          .from("blocked_ips")
          .update({ hits: (block.hits ?? 0) + 1, expires_at: blockedUntil })
          .eq("id", block.id);
      } else {
        await admin.from("blocked_ips").insert({
          ip: event.ip,
          geo: event.geo ?? null,
          reason: reasons[0] ?? "automatic mitigation",
          hits: 1,
          blocked_at: now.toISOString(),
          expires_at: blockedUntil,
          active: true,
          source: "automatic",
        });
      }
      blocked = true;
      await admin.from("audit_logs").insert({
        occurred_at: now.toISOString(),
        actor_email: "detection-engine",
        action: "ip.blocked",
        target: event.ip,
        details: { reasons, score, until: blockedUntil },
      });
    }
  }

  if (event.tokenId) {
    const { data: token } = await admin
      .from("api_tokens")
      .select("id,uses,failures,ips")
      .eq("token_id", event.tokenId)
      .maybeSingle();
    if (token) {
      const ips = Array.from(new Set([...(token.ips ?? []), event.ip])).slice(0, 25);
      await admin
        .from("api_tokens")
        .update({
          uses: (token.uses ?? 0) + 1,
          failures: (token.failures ?? 0) + (event.tokenValid === false ? 1 : 0),
          last_seen_at: now.toISOString(),
          ips,
        })
        .eq("id", token.id);
    } else {
      await admin.from("api_tokens").insert({
        token_id: event.tokenId,
        subject: event.subject ?? null,
        state: event.tokenValid === false ? "expired" : "active",
        uses: 1,
        failures: event.tokenValid === false ? 1 : 0,
        last_seen_at: now.toISOString(),
        ips: [event.ip],
      });
    }
  }

  await admin.from("detection_settings").update({ last_evaluated_at: now.toISOString() }).eq("id", "default");

  return {
    requestId: request.id,
    threatId: threat.id,
    verdict,
    score,
    severity,
    reasons,
    features,
    alertId,
    blocked,
    denylisted: Boolean(block),
    blockedUntil,
  };
}
