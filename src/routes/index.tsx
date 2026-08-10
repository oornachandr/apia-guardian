import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  Boxes,
  ShieldAlert,
  ShieldBan,
  Timer,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ConsoleLayout, PageHeader } from "@/layouts/console-layout";
import { StatCard } from "@/components/stat-card";
import { ChartFrame } from "@/components/chart-frame";
import { Pill, SeverityBadge, StateBadge, StatusBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  alerts,
  apiLogs,
  blockedIps,
  compact,
  failedLogins,
  overview,
  relativeTime,
  requestsPerHour,
  responseTimeSeries,
  statusDistribution,
  threatDistribution,
  threatTimeline,
  topApis,
  topClients,
  trafficTrend,
} from "@/lib/mock-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sentinel — API Threat Detection Console" },
      {
        name: "description",
        content:
          "Real-time REST API monitoring console: traffic analytics, rate-limit abuse detection, JWT misuse tracking and Isolation Forest anomaly scoring.",
      },
      { property: "og:title", content: "Sentinel — API Threat Detection Console" },
      {
        property: "og:description",
        content: "Monitor REST API traffic, detect abuse and score anomalies from a single security dashboard.",
      },
    ],
  }),
  component: Overview,
});

const axis = {
  stroke: "var(--color-muted-foreground)",
  fontSize: 11,
  tickLine: false,
  axisLine: false,
} as const;

const tooltipStyle = {
  contentStyle: {
    background: "var(--color-popover)",
    border: "1px solid var(--color-border)",
    borderRadius: "8px",
    fontSize: "12px",
    color: "var(--color-popover-foreground)",
  },
  labelStyle: { color: "var(--color-muted-foreground)" },
} as const;

const PIE_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
];

function Overview() {
  return (
    <ConsoleLayout>
      <PageHeader
        title="Security overview"
        description="Aggregated telemetry across all monitored REST endpoints for the last 24 hours."
        actions={
          <>
            <Pill tone="success">collector healthy</Pill>
            <Button asChild size="sm">
              <Link to="/alerts">
                Review alerts <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <StatCard label="Monitored APIs" value={String(overview.totalApis)} icon={Boxes} hint="all healthy" />
        <StatCard label="Total requests" value={compact(overview.totalRequests)} delta={12} icon={Activity} />
        <StatCard label="Active users" value={compact(overview.activeUsers)} delta={4} icon={Users} />
        <StatCard
          label="Threats detected"
          value={compact(overview.threatsDetected)}
          delta={31}
          icon={ShieldAlert}
          tone="critical"
        />
        <StatCard label="Blocked IPs" value={String(overview.blockedIps)} icon={ShieldBan} tone="primary" hint="auto-mitigated" />
        <StatCard label="Today's requests" value={compact(overview.todayRequests)} delta={-3} icon={Timer} />
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-3">
        <ChartFrame
          title="API traffic trend"
          subtitle="Requests vs blocked traffic — 30 days"
          className="xl:col-span-2"
          height={280}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trafficTrend} margin={{ left: -18, right: 6, top: 6 }}>
              <defs>
                <linearGradient id="gReq" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gBlk" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-chart-4)" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="var(--color-chart-4)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="date" {...axis} interval={3} />
              <YAxis {...axis} tickFormatter={compact} />
              <Tooltip {...tooltipStyle} />
              <Area type="monotone" dataKey="requests" stroke="var(--color-chart-1)" fill="url(#gReq)" strokeWidth={2} />
              <Area type="monotone" dataKey="blocked" stroke="var(--color-chart-4)" fill="url(#gBlk)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartFrame>

        <ChartFrame title="Threat distribution" subtitle="By detection category" height={280}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={threatDistribution} dataKey="value" nameKey="name" innerRadius={55} outerRadius={88} paddingAngle={2}>
                {threatDistribution.map((entry, i) => (
                  <Cell key={entry.name} fill={PIE_COLORS[i % PIE_COLORS.length]} stroke="var(--color-card)" />
                ))}
              </Pie>
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Tooltip {...tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
        </ChartFrame>
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-3">
        <ChartFrame title="Requests per hour" subtitle="Volume and error count">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={requestsPerHour} margin={{ left: -20, right: 6 }}>
              <CartesianGrid stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="hour" {...axis} interval={3} />
              <YAxis {...axis} tickFormatter={compact} />
              <Tooltip {...tooltipStyle} />
              <Bar dataKey="requests" fill="var(--color-chart-1)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="errors" fill="var(--color-chart-4)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>

        <ChartFrame title="Status code distribution" subtitle="Rolling 24h">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={statusDistribution} layout="vertical" margin={{ left: 4, right: 12 }}>
              <CartesianGrid stroke="var(--color-border)" horizontal={false} />
              <XAxis type="number" {...axis} tickFormatter={compact} />
              <YAxis type="category" dataKey="code" {...axis} width={38} />
              <Tooltip {...tooltipStyle} />
              <Bar dataKey="count" radius={[0, 3, 3, 0]}>
                {statusDistribution.map((s, i) => (
                  <Cell key={s.code} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>

        <ChartFrame title="Response time percentiles" subtitle="p50 / p95 / p99 in ms">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={responseTimeSeries} margin={{ left: -22, right: 6 }}>
              <CartesianGrid stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="hour" {...axis} interval={4} />
              <YAxis {...axis} />
              <Tooltip {...tooltipStyle} />
              <Line type="monotone" dataKey="p50" stroke="var(--color-chart-3)" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="p95" stroke="var(--color-chart-1)" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="p99" stroke="var(--color-chart-4)" dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-3">
        <ChartFrame title="Threat timeline" subtitle="Detections stacked by severity" className="xl:col-span-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={threatTimeline} margin={{ left: -24, right: 6 }}>
              <CartesianGrid stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="hour" {...axis} interval={2} />
              <YAxis {...axis} />
              <Tooltip {...tooltipStyle} />
              <Bar dataKey="low" stackId="s" fill="var(--color-chart-2)" />
              <Bar dataKey="medium" stackId="s" fill="var(--color-chart-5)" />
              <Bar dataKey="high" stackId="s" fill="var(--color-chart-1)" />
              <Bar dataKey="critical" stackId="s" fill="var(--color-chart-4)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>

        <section className="panel p-4">
          <h3 className="text-sm font-semibold">Top clients</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">Highest volume source IPs</p>
          <ul className="mt-3 space-y-2.5">
            {topClients.map((c) => (
              <li key={c.ip} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="num font-medium">{c.ip}</span>
                  <span className="text-muted-foreground">{c.geo}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.round((c.requests / topClients[0]!.requests) * 100)}%` }}
                    />
                  </div>
                  <span className="num w-12 text-right text-[11px] text-muted-foreground">{compact(c.requests)}</span>
                  <Pill tone={c.threatScore > 0.7 ? "critical" : c.threatScore > 0.4 ? "medium" : "success"}>
                    {c.threatScore.toFixed(2)}
                  </Pill>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-2">
        <section className="panel overflow-hidden">
          <header className="flex items-center justify-between border-b border-border px-4 py-3">
            <h3 className="text-sm font-semibold">Recent alerts</h3>
            <Button asChild variant="ghost" size="sm">
              <Link to="/alerts">View all</Link>
            </Button>
          </header>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Severity</TableHead>
                <TableHead>Alert</TableHead>
                <TableHead>Source</TableHead>
                <TableHead className="text-right">When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {alerts.slice(0, 7).map((a) => (
                <TableRow key={a.id}>
                  <TableCell>
                    <SeverityBadge severity={a.severity} />
                  </TableCell>
                  <TableCell className="max-w-[260px] truncate text-xs">{a.title}</TableCell>
                  <TableCell className="num text-xs text-muted-foreground">{a.source}</TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground">{relativeTime(a.ts)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>

        <section className="panel overflow-hidden">
          <header className="flex items-center justify-between border-b border-border px-4 py-3">
            <h3 className="text-sm font-semibold">Recent requests</h3>
            <Button asChild variant="ghost" size="sm">
              <Link to="/requests">Inspect stream</Link>
            </Button>
          </header>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Endpoint</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Latency</TableHead>
                <TableHead className="text-right">Client</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {apiLogs.slice(0, 7).map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="num text-xs">
                    <span className="text-muted-foreground">{l.method}</span> {l.endpoint}
                  </TableCell>
                  <TableCell>
                    <StatusBadge code={l.status} />
                  </TableCell>
                  <TableCell className="num text-xs">{l.responseTime}ms</TableCell>
                  <TableCell className="num text-right text-xs text-muted-foreground">{l.ip}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>

        <section className="panel overflow-hidden">
          <header className="flex items-center justify-between border-b border-border px-4 py-3">
            <h3 className="text-sm font-semibold">Blocked IPs</h3>
            <Button asChild variant="ghost" size="sm">
              <Link to="/blocked-ips">Manage</Link>
            </Button>
          </header>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>IP</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead className="text-right">Hits</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {blockedIps.slice(0, 6).map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="num text-xs">{b.ip}</TableCell>
                  <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground">{b.reason}</TableCell>
                  <TableCell className="num text-right text-xs">{compact(b.hits)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>

        <section className="panel overflow-hidden">
          <header className="flex items-center justify-between border-b border-border px-4 py-3">
            <h3 className="text-sm font-semibold">Failed logins</h3>
            <Pill tone="medium">{failedLogins.length} in window</Pill>
          </header>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>IP</TableHead>
                <TableHead className="text-right">When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {failedLogins.slice(0, 6).map((f) => (
                <TableRow key={f.id}>
                  <TableCell className="text-xs">{f.user}</TableCell>
                  <TableCell className="num text-xs text-muted-foreground">{f.ip}</TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground">{relativeTime(f.ts)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      </div>

      <section className="panel mt-3 overflow-hidden">
        <header className="border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold">Top APIs by volume</h3>
        </header>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Endpoint</TableHead>
              <TableHead>Requests</TableHead>
              <TableHead>p95 latency</TableHead>
              <TableHead className="text-right">Health</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {topApis.map((a) => (
              <TableRow key={a.endpoint}>
                <TableCell className="num text-xs">{a.endpoint}</TableCell>
                <TableCell className="num text-xs">{compact(a.requests)}</TableCell>
                <TableCell className="num text-xs">{a.p95}ms</TableCell>
                <TableCell className="text-right">
                  <StateBadge state={a.p95 > 700 ? "acknowledged" : "active"} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </ConsoleLayout>
  );
}
