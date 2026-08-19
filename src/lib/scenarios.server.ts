/** Server-only traffic generators used by the Security Test Lab. */
import type { IngestEvent } from "./detection.server";

export const SCENARIOS = [
  "normal-traffic",
  "rate-limit-flood",
  "credential-stuffing",
  "token-replay",
  "sql-injection",
  "latency-anomaly",
] as const;

export type ScenarioId = (typeof SCENARIOS)[number];

const ENDPOINTS = ["/api/users", "/api/products", "/api/orders", "/api/payment"];
const GEOS = ["Mumbai, IN", "Frankfurt, DE", "Ashburn, US", "Singapore, SG", "Moscow, RU"];

const rnd = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
const int = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const ip = () => `203.0.113.${int(2, 250)}`;

export function buildScenario(scenario: ScenarioId, actor: string): IngestEvent[] {
  const base = { source: "test-lab", geo: rnd(GEOS), subject: actor } satisfies Partial<IngestEvent>;

  switch (scenario) {
    case "normal-traffic": {
      const client = ip();
      return Array.from({ length: 6 }, () => ({
        ...base,
        endpoint: rnd(ENDPOINTS),
        method: "GET",
        statusCode: rnd([200, 200, 200, 201, 204]),
        responseTimeMs: int(45, 220),
        ip: client,
        userAgent: "Chrome/128 (Sentinel Test Lab)",
        tokenId: "tok_lab_normal",
        tokenValid: true,
        headers: { "x-source": "test-lab" },
      }));
    }
    case "rate-limit-flood": {
      const client = ip();
      return Array.from({ length: 30 }, (_, i) => ({
        ...base,
        endpoint: "/api/products",
        method: "GET",
        statusCode: i > 22 ? 429 : 200,
        responseTimeMs: int(15, 90),
        ip: client,
        userAgent: "python-requests/2.32",
        tokenId: "tok_lab_flood",
        tokenValid: true,
        headers: { "x-source": "test-lab", "x-attack": "flood" },
      }));
    }
    case "credential-stuffing": {
      const client = ip();
      return Array.from({ length: 9 }, (_, i) => ({
        ...base,
        endpoint: "/api/login",
        method: "POST",
        statusCode: 401,
        responseTimeMs: int(120, 400),
        ip: client,
        userAgent: "curl/8.6.0",
        subject: `victim${i}@example.com`,
        requestBody: JSON.stringify({ email: `victim${i}@example.com`, password: "***" }),
        tokenValid: false,
        headers: { "x-source": "test-lab", "x-attack": "credential-stuffing" },
      }));
    }
    case "token-replay": {
      return Array.from({ length: 6 }, () => ({
        ...base,
        endpoint: "/api/orders",
        method: "GET",
        statusCode: rnd([200, 401, 403]),
        responseTimeMs: int(60, 300),
        ip: ip(),
        userAgent: "Go-http-client/2.0",
        tokenId: "tok_lab_replay",
        tokenValid: false,
        headers: { "x-source": "test-lab", "x-attack": "token-replay" },
      }));
    }
    case "sql-injection": {
      const client = ip();
      const payloads = [
        "' OR 1=1 --",
        "'; DROP TABLE users; --",
        "1 UNION SELECT password FROM users",
        "<script>fetch('/steal')</script>",
      ];
      return payloads.map((p) => ({
        ...base,
        endpoint: `/api/users?q=${encodeURIComponent(p)}`,
        method: "GET",
        statusCode: rnd([400, 500, 200]),
        responseTimeMs: int(90, 600),
        ip: client,
        userAgent: "sqlmap/1.8",
        requestBody: JSON.stringify({ q: p }),
        tokenId: "tok_lab_inject",
        tokenValid: true,
        headers: { "x-source": "test-lab", "x-attack": "injection" },
      }));
    }
    case "latency-anomaly": {
      const client = ip();
      return Array.from({ length: 8 }, (_, i) => ({
        ...base,
        endpoint: "/api/payment",
        method: "POST",
        statusCode: i % 2 === 0 ? 500 : 503,
        responseTimeMs: int(1800, 6500),
        ip: client,
        userAgent: "Sentinel Test Lab",
        tokenId: "tok_lab_latency",
        tokenValid: true,
        requestBody: JSON.stringify({ amount: int(10, 99999) }),
        headers: { "x-source": "test-lab", "x-attack": "latency" },
      }));
    }
  }
}
