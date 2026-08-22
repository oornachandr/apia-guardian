import { createFileRoute } from "@tanstack/react-router";
import { Activity, Boxes, ShieldAlert, ShieldBan, Siren, Timer } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageHeader } from "@/layouts/console-layout";
import { StatCard } from "@/components/stat-card";
import { ChartFrame } from "@/components/chart-frame";
import { LiveFeed } from "@/components/live-feed";
import { Pill, StatusBadge, VerdictBadge } from "@/components/badges";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  useAlerts,
  useMetrics,
  useRequestRate,
  useRequests,
  useStatusDistribution,
  useThreatCategories,
  useTopEndpoints,
  useTrafficByHour,
} from "@/lib/queries";
import { clockTime, compact, relativeTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Overview — Sentinel API Threat Detection" },
      {
        name: "description",
        content: "Live API traffic KPIs, request-rate window, status mix and threat categories computed from stored request events.",
      },
      { property: "og:title", content: "Overview — Sentinel API Threat Detection" },
      { property: "og:description", content: "Real-time API monitoring KPIs and threat activity." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

const PIE_TONES = ["var(--color-critical)", "var(--color-warning)", "var(--color-primary)", "var(--color-info)", "var(--color-success)"];

function DashboardPage() {
  const metrics = useMetrics();
  const rate = useRequestRate(20);
  const traffic = useTrafficByHour(24);
  const statuses = useStatusDistribution();
  const categories = useThreatCategories();
  const endpoints = useTopEndpoints(8);
  const requests = useRequests(12);
  const alerts = useAlerts(8);

  const m = metrics.data;
  const empty = metrics.isSuccess && (m?.total_requests ?? 0) === 0;

  return (
    <>
      <PageHeader
        title="Operations overview"
        description="Every number below is computed in Postgres from ingested API request events — nothing is hardcoded."
        actions={<Pill tone="neutral">{m ? `${compact(m.total_requests)} events stored` : "loading…"}</Pill>}
      />

      {metrics.isError ? (
        <div className="panel mb-6 border-critical/40 p-4 text-sm text-critical">
          Could not load metrics: {metrics.error.message}
        </div>
      ) : null}

      {empty ? (
        <div className="panel mb-6 p-4 text-sm text-muted-foreground">
          No request events stored yet. Generate traffic from the <strong>Security Test Lab</strong> or POST to{" "}
          <code className="num">/api/public/ingest</code> — this dashboard updates live as rows arrive.
        </div>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Requests (24h)" value={compact(m?.requests_24h ?? 0)} icon={Activity} tone="primary" hint={`${m?.requests_last_minute ?? 0} in the last minute`} />
        <StatCard label="Suspicious verdicts" value={compact(m?.threats_24h ?? 0)} icon={ShieldAlert} tone="critical" hint={`${m?.threats_total ?? 0} total`} />
        <StatCard label="Open alerts" value={compact(m?.alerts_open ?? 0)} icon={Siren} hint={`${m?.alerts_total ?? 0} lifetime`} />
        <StatCard label="Blocked IPs" value={compact(m?.blocked_active ?? 0)} icon={ShieldBan} hint="active blocks" />
        <StatCard label="Error rate (24h)" value={`${m?.error_rate ?? 0}%`} icon={Boxes} hint={`${m?.monitored_endpoints ?? 0} endpoints monitored`} />
        <StatCard label="Avg response" value={`${m?.avg_response_ms ?? 0} ms`} icon={Timer} hint={`${m?.active_subjects ?? 0} active subjects`} />
      </section>

      <section className="mt-6 grid gap-3 lg:grid-cols-3">
        <ChartFrame
          title="Live request rate"
          subtitle="Per-minute buckets from api_requests, refreshed by Postgres change events"
          className="lg:col-span-2"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={rate.data ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="bucket" tickFormatter={(v: string) => clockTime(v)} tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
              <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" allowDecimals={false} />
              <Tooltip labelFormatter={(v) => clockTime(String(v))} contentStyle={{ fontSize: 12 }} />
              <Area type="monotone" dataKey="requests" stroke="var(--color-primary)" fill="var(--color-primary)" fillOpacity={0.15} />
              <Area type="monotone" dataKey="suspicious" stroke="var(--color-critical)" fill="var(--color-critical)" fillOpacity={0.2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartFrame>

        <LiveFeed height={260} />
      </section>

      <section className="mt-6 grid gap-3 lg:grid-cols-3">
        <ChartFrame title="Traffic by hour" subtitle="Requests vs blocked/suspicious over 24h" className="lg:col-span-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={traffic.data ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="bucket" tickFormatter={(v: string) => new Date(v).getHours().toString().padStart(2, "0")} tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
              <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" allowDecimals={false} />
              <Tooltip labelFormatter={(v) => new Date(String(v)).toLocaleString()} contentStyle={{ fontSize: 12 }} />
              <Bar dataKey="requests" fill="var(--color-primary)" radius={[2, 2, 0, 0]} />
              <Bar dataKey="blocked" fill="var(--color-critical)" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>

        <ChartFrame title="Threat categories" subtitle="Grouped from persisted alerts">
          {(categories.data ?? []).length === 0 ? (
            <div className="grid h-full place-items-center text-xs text-muted-foreground">No alerts recorded yet.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={categories.data ?? []} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                  {(categories.data ?? []).map((_, i) => (
                    <Cell key={i} fill={PIE_TONES[i % PIE_TONES.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartFrame>
      </section>

      <section className="mt-6 grid gap-3 lg:grid-cols-2">
        <ChartFrame title="Status code distribution" subtitle="All stored request events">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={statuses.data ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="code" tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
              <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" allowDecimals={false} />
              <Tooltip contentStyle={{ fontSize: 12 }} />
              <Bar dataKey="count" fill="var(--color-info)" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>

        <ChartFrame title="p95 response time by endpoint" subtitle="percentile_disc(0.95) computed in SQL">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={endpoints.data ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="endpoint" tick={{ fontSize: 10 }} stroke="var(--color-muted-foreground)" hide />
              <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
              <Tooltip contentStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="p95_ms" stroke="var(--color-warning)" dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
      </section>

      <section className="mt-6 grid gap-3 lg:grid-cols-2">
        <div className="panel p-4">
          <h3 className="text-sm font-semibold">Latest requests</h3>
          <div className="mt-3 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Endpoint</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Verdict</TableHead>
                  <TableHead>When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(requests.data ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-xs text-muted-foreground">
                      {requests.isLoading ? "Loading…" : "No requests stored yet."}
                    </TableCell>
                  </TableRow>
                ) : (
                  (requests.data ?? []).map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="max-w-[220px] truncate text-xs">
                        <span className="num text-muted-foreground">{r.method}</span> {r.endpoint}
                      </TableCell>
                      <TableCell>
                        <StatusBadge code={r.status_code} />
                      </TableCell>
                      <TableCell>
                        <VerdictBadge verdict={r.verdict} />
                      </TableCell>
                      <TableCell className="num text-xs text-muted-foreground">{relativeTime(r.occurred_at)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        <div className="panel p-4">
          <h3 className="text-sm font-semibold">Recent alerts</h3>
          <ul className="mt-3 space-y-2">
            {(alerts.data ?? []).length === 0 ? (
              <li className="text-xs text-muted-foreground">{alerts.isLoading ? "Loading…" : "No alerts yet."}</li>
            ) : (
              (alerts.data ?? []).map((a) => (
                <li key={a.id} className="rounded-md border border-border p-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium">{a.title}</p>
                    <Pill tone={a.severity === "critical" ? "critical" : a.severity === "high" ? "high" : "medium"}>
                      {a.severity}
                    </Pill>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {a.category} · {a.source_ip ?? "—"} · {relativeTime(a.occurred_at)} · {a.status}
                  </p>
                </li>
              ))
            )}
          </ul>
        </div>
      </section>
    </>
  );
}
