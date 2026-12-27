import { requireStaff } from "@/lib/require-staff";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Copy, Terminal } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/layouts/console-layout";
import { Pill } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/api-docs")({
  beforeLoad: requireStaff,
  head: () => ({
    meta: [
      { title: "API Reference — Sentinel" },
      {
        name: "description",
        content: "Swagger-style reference for the monitored demo endpoints and the Sentinel monitoring, alerting and threat APIs.",
      },
      { property: "og:title", content: "API Reference — Sentinel" },
      { property: "og:description", content: "Interactive endpoint reference for the monitored REST surface." },
    ],
  }),
  component: ApiDocs,
});

interface Endpoint {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  group: string;
  summary: string;
  auth: string;
  request?: string;
  response: string;
}

const ENDPOINTS: Endpoint[] = [
  {
    method: "POST",
    path: "/api/auth/login",
    group: "Authentication",
    summary: "Exchange credentials for an access + refresh token pair.",
    auth: "public",
    request: `{\n  "email": "admin@sentinel.dev",\n  "password": "••••••••"\n}`,
    response: `{\n  "access_token": "eyJhbGciOi...",\n  "refresh_token": "eyJhbGciOi...",\n  "token_type": "bearer",\n  "expires_in": 900,\n  "role": "admin"\n}`,
  },
  {
    method: "POST",
    path: "/api/auth/register",
    group: "Authentication",
    summary: "Create an account. Passwords are hashed with bcrypt before storage.",
    auth: "public",
    request: `{\n  "name": "Aarav Menon",\n  "email": "aarav@sentinel.dev",\n  "password": "••••••••"\n}`,
    response: `{ "id": "usr_rl1", "role": "user", "status": "active" }`,
  },
  {
    method: "POST",
    path: "/api/auth/refresh",
    group: "Authentication",
    summary: "Rotate a refresh token and issue a new access token.",
    auth: "refresh token",
    response: `{ "access_token": "eyJhbGciOi...", "expires_in": 900 }`,
  },
  {
    method: "GET",
    path: "/api/users",
    group: "Demo endpoints",
    summary: "List user accounts. Monitored by the collector.",
    auth: "bearer · admin",
    response: `[{ "id": "usr_rl1", "email": "aarav@sentinel.dev", "role": "admin" }]`,
  },
  {
    method: "GET",
    path: "/api/products",
    group: "Demo endpoints",
    summary: "Public product catalogue used to generate baseline traffic.",
    auth: "public",
    response: `[{ "id": "prd_1", "name": "Starter plan", "price": 0 }]`,
  },
  {
    method: "POST",
    path: "/api/payment",
    group: "Demo endpoints",
    summary: "Simulated payment intent. Rate limited to 30 req/min.",
    auth: "bearer",
    request: `{ "amount": 4999, "currency": "INR", "method": "card" }`,
    response: `{ "id": "pay_88f2", "status": "requires_confirmation" }`,
  },
  {
    method: "GET",
    path: "/api/monitor/requests",
    group: "Monitoring",
    summary: "Paginated request telemetry with filters for endpoint, IP and verdict.",
    auth: "bearer · analyst",
    response: `{ "total": 223666, "items": [{ "endpoint": "/api/login", "status": 401, "response_time": 96 }] }`,
  },
  {
    method: "GET",
    path: "/api/monitor/threats",
    group: "Monitoring",
    summary: "Anomaly predictions with confidence scores and feature vectors.",
    auth: "bearer · analyst",
    response: `{ "items": [{ "verdict": "suspicious", "confidence": 0.94, "model": "isolation-forest" }] }`,
  },
  {
    method: "POST",
    path: "/api/monitor/blocked-ips",
    group: "Mitigation",
    summary: "Add a client IP to the denylist with an optional TTL.",
    auth: "bearer · admin",
    request: `{ "ip": "203.0.113.42", "ttl_hours": 24, "reason": "rate limit" }`,
    response: `{ "id": "blk_84", "ip": "203.0.113.42", "permanent": false }`,
  },
  {
    method: "DELETE",
    path: "/api/monitor/blocked-ips/{ip}",
    group: "Mitigation",
    summary: "Release a blocked IP address.",
    auth: "bearer · admin",
    response: `{ "released": true }`,
  },
  {
    method: "GET",
    path: "/api/reports/{period}",
    group: "Analytics",
    summary: "Generate a daily, weekly or monthly report. Supports CSV and PDF.",
    auth: "bearer · analyst",
    response: `{ "period": "weekly", "requests": 512904, "threats": 641, "blocked": 2874 }`,
  },
];

const METHOD_TONE = {
  GET: "border-info/30 bg-info/10 text-info",
  POST: "border-success/30 bg-success/10 text-success",
  PATCH: "border-warning/35 bg-warning/15 text-warning",
  DELETE: "border-critical/40 bg-critical/15 text-critical",
} as const;

const GROUPS = ["Authentication", "Demo endpoints", "Monitoring", "Mitigation", "Analytics"];

function ApiDocs() {
  const [open, setOpen] = useState<string | null>(ENDPOINTS[0]!.path);

  return (
    <>
      <PageHeader
        title="API reference"
        description="Generated endpoint reference mirroring the Swagger UI served by the backend at /docs. Request and response payloads are illustrative."
        actions={<Pill tone="neutral">OpenAPI 3.1</Pill>}
      />

      <div className="space-y-5">
        {GROUPS.map((group) => (
          <section key={group}>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group}</h2>
            <div className="space-y-2">
              {ENDPOINTS.filter((e) => e.group === group).map((e) => {
                const isOpen = open === e.path;
                return (
                  <article key={e.path} className="panel overflow-hidden">
                    <button
                      className="flex w-full items-center gap-3 px-4 py-3 text-left"
                      onClick={() => setOpen(isOpen ? null : e.path)}
                    >
                      <span
                        className={cn(
                          "num w-16 rounded border px-1.5 py-0.5 text-center text-[11px] font-bold",
                          METHOD_TONE[e.method],
                        )}
                      >
                        {e.method}
                      </span>
                      <span className="num text-sm font-medium">{e.path}</span>
                      <span className="hidden flex-1 truncate text-xs text-muted-foreground sm:block">{e.summary}</span>
                      <Pill tone="neutral">{e.auth}</Pill>
                    </button>
                    {isOpen ? (
                      <div className="space-y-3 border-t border-border px-4 py-3">
                        <p className="text-xs text-muted-foreground sm:hidden">{e.summary}</p>
                        {e.request ? (
                          <div>
                            <p className="mb-1.5 text-[11px] font-semibold uppercase text-muted-foreground">Request body</p>
                            <pre className="num overflow-x-auto rounded-md bg-muted p-3 text-xs">{e.request}</pre>
                          </div>
                        ) : null}
                        <div>
                          <p className="mb-1.5 text-[11px] font-semibold uppercase text-muted-foreground">200 response</p>
                          <pre className="num overflow-x-auto rounded-md bg-muted p-3 text-xs">{e.response}</pre>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const curl = `curl -X ${e.method} https://api.sentinel.dev${e.path} \\\n  -H "Authorization: Bearer $TOKEN"`;
                              void navigator.clipboard.writeText(curl);
                              toast.success("cURL command copied");
                            }}
                          >
                            <Copy className="size-3.5" />
                            Copy cURL
                          </Button>
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <Terminal className="size-3" />
                            Rate limited per the active policy for this scope
                          </span>
                        </div>
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
