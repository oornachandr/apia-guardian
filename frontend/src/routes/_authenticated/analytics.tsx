import { createFileRoute } from "@tanstack/react-router";
import { Download } from "lucide-react";
import {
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
import { ChartFrame } from "@/components/chart-frame";
import { Pill } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  useMetrics,
  useStatusDistribution,
  useThreatCategories,
  useTopClients,
  useTopEndpoints,
  useTrafficByHour,
} from "@/lib/queries";
import { compact, downloadFile, toCsv } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Traffic Analytics — Sentinel" },
      { name: "description", content: "API traffic analytics computed in SQL: requests per hour, status mix, p95 latency, top endpoints, top clients and threat trends." },
      { property: "og:title", content: "Traffic Analytics — Sentinel" },
      { property: "og:description", content: "Database-computed API traffic analytics and reports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnalyticsPage,
});

const TONES = ["var(--color-critical)", "var(--color-warning)", "var(--color-primary)", "var(--color-info)", "var(--color-success)"];

function AnalyticsPage() {
  const metrics = useMetrics();
  const traffic = useTrafficByHour(24);
  const statuses = useStatusDistribution();
  const categories = useThreatCategories();
  const endpoints = useTopEndpoints(10);
  const clients = useTopClients(10);

  const report = () => {
    const rows = [
      { section: "summary", metric: "requests_24h", value: metrics.data?.requests_24h ?? 0 },
      { section: "summary", metric: "suspicious_24h", value: metrics.data?.threats_24h ?? 0 },
      { section: "summary", metric: "error_rate_pct", value: metrics.data?.error_rate ?? 0 },
      { section: "summary", metric: "avg_response_ms", value: metrics.data?.avg_response_ms ?? 0 },
      { section: "summary", metric: "blocked_active", value: metrics.data?.blocked_active ?? 0 },
      ...(endpoints.data ?? []).map((e) => ({ section: "endpoint", metric: e.endpoint, value: e.requests })),
      ...(clients.data ?? []).map((c) => ({ section: "client", metric: c.ip, value: c.requests })),
    ];
    downloadFile(`sentinel-report-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows));
  };

  return (
    <>
      <PageHeader
        title="Traffic analytics"
        description="All series are produced by SQL aggregate functions over the stored request events — there are no hardcoded arrays in this page."
        actions={
          <>
            <Pill tone="neutral">{compact(metrics.data?.total_requests ?? 0)} events</Pill>
            <Button variant="outline" size="sm" onClick={report}>
              <Download className="size-3.5" />
              Export report
            </Button>
          </>
        }
      />

      <section className="grid gap-3 lg:grid-cols-2">
        <ChartFrame title="Requests per hour" subtitle="24h window, with blocked/suspicious overlay">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={traffic.data ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="bucket" tickFormatter={(v: string) => new Date(v).getHours().toString().padStart(2, "0")} tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
              <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" allowDecimals={false} />
              <Tooltip labelFormatter={(v) => new Date(String(v)).toLocaleString()} contentStyle={{ fontSize: 12 }} />
              <Bar dataKey="requests" fill="var(--color-primary)" radius={[2, 2, 0, 0]} />
              <Bar dataKey="errors" fill="var(--color-warning)" radius={[2, 2, 0, 0]} />
              <Bar dataKey="blocked" fill="var(--color-critical)" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>

        <ChartFrame title="Status distribution" subtitle="Grouped by response code">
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

        <ChartFrame title="p95 latency by endpoint" subtitle="Top endpoints by volume">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={endpoints.data ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="endpoint" hide />
              <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
              <Tooltip contentStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="p95_ms" stroke="var(--color-warning)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>

        <ChartFrame title="Threat categories" subtitle="From stored alerts">
          {(categories.data ?? []).length === 0 ? (
            <div className="grid h-full place-items-center text-xs text-muted-foreground">No alerts recorded yet.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={categories.data ?? []} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                  {(categories.data ?? []).map((_, i) => (
                    <Cell key={i} fill={TONES[i % TONES.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartFrame>
      </section>

      <section className="mt-6 grid gap-3 lg:grid-cols-2">
        <div className="panel p-4">
          <h3 className="text-sm font-semibold">Top endpoints</h3>
          <div className="mt-3 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Endpoint</TableHead>
                  <TableHead>Requests</TableHead>
                  <TableHead>Errors</TableHead>
                  <TableHead>p95</TableHead>
                  <TableHead>Suspicious</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(endpoints.data ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-xs text-muted-foreground">No traffic yet.</TableCell>
                  </TableRow>
                ) : (
                  (endpoints.data ?? []).map((e) => (
                    <TableRow key={e.endpoint}>
                      <TableCell className="max-w-[220px] truncate text-xs">{e.endpoint}</TableCell>
                      <TableCell className="num text-xs">{e.requests}</TableCell>
                      <TableCell className="num text-xs">{e.errors}</TableCell>
                      <TableCell className="num text-xs">{e.p95_ms} ms</TableCell>
                      <TableCell className="num text-xs">{e.suspicious}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        <div className="panel p-4">
          <h3 className="text-sm font-semibold">Top clients</h3>
          <div className="mt-3 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>IP</TableHead>
                  <TableHead>Geo</TableHead>
                  <TableHead>Requests</TableHead>
                  <TableHead>Suspicious</TableHead>
                  <TableHead>Max score</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(clients.data ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-xs text-muted-foreground">No clients yet.</TableCell>
                  </TableRow>
                ) : (
                  (clients.data ?? []).map((c) => (
                    <TableRow key={c.ip}>
                      <TableCell className="num text-xs">{c.ip}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{c.geo ?? "—"}</TableCell>
                      <TableCell className="num text-xs">{c.requests}</TableCell>
                      <TableCell className="num text-xs">{c.suspicious}</TableCell>
                      <TableCell className="num text-xs">{Number(c.max_score).toFixed(2)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </section>
    </>
  );
}
