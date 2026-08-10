import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { FileDown, FileText } from "lucide-react";
import { toast } from "sonner";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ConsoleLayout, PageHeader } from "@/layouts/console-layout";
import { ChartFrame } from "@/components/chart-frame";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Activity, ShieldAlert, ShieldBan, Timer } from "lucide-react";
import { compact, requestsPerHour, responseTimeSeries, threatTimeline, topApis, trafficTrend } from "@/lib/mock-data";
import { downloadFile, toCsv } from "@/services/monitoring";

export const Route = createFileRoute("/analytics")({
  head: () => ({
    meta: [
      { title: "Traffic Analytics & Reports — Sentinel" },
      {
        name: "description",
        content: "Daily, weekly and monthly API traffic reports with threat trends, latency percentiles and CSV/PDF export.",
      },
      { property: "og:title", content: "Traffic Analytics & Reports — Sentinel" },
      { property: "og:description", content: "Generate and export daily, weekly and monthly API security reports." },
    ],
  }),
  component: Analytics,
});

const axis = { stroke: "var(--color-muted-foreground)", fontSize: 11, tickLine: false, axisLine: false } as const;
const tip = {
  contentStyle: {
    background: "var(--color-popover)",
    border: "1px solid var(--color-border)",
    borderRadius: 8,
    fontSize: 12,
  },
} as const;

const RANGES = {
  daily: { label: "Daily", slice: 1, requests: 74_218, threats: 96, blocked: 412, p95: 318 },
  weekly: { label: "Weekly", slice: 7, requests: 512_904, threats: 641, blocked: 2_874, p95: 344 },
  monthly: { label: "Monthly", slice: 30, requests: 2_118_770, threats: 2_612, blocked: 11_390, p95: 361 },
} as const;

function Analytics() {
  const [range, setRange] = useState<keyof typeof RANGES>("weekly");
  const report = RANGES[range];
  const trend = trafficTrend.slice(-report.slice === 1 ? -7 : -report.slice);

  return (
    <ConsoleLayout>
      <PageHeader
        title="Analytics & reports"
        description="Aggregated traffic and threat reporting with exportable summaries for compliance review."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadFile(
                  `sentinel-${range}-report.csv`,
                  toCsv(trafficTrend.slice(-report.slice === 1 ? -7 : -report.slice)),
                )
              }
            >
              <FileDown className="size-3.5" />
              Export CSV
            </Button>
            <Button
              size="sm"
              onClick={() => {
                toast.info("Opening print dialog — save as PDF to export the report");
                setTimeout(() => window.print(), 250);
              }}
            >
              <FileText className="size-3.5" />
              Export PDF
            </Button>
          </>
        }
      />

      <Tabs value={range} onValueChange={(v) => setRange(v as keyof typeof RANGES)} className="mb-3">
        <TabsList>
          <TabsTrigger value="daily">Daily</TabsTrigger>
          <TabsTrigger value="weekly">Weekly</TabsTrigger>
          <TabsTrigger value="monthly">Monthly</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={`${report.label} requests`} value={compact(report.requests)} delta={9} icon={Activity} />
        <StatCard label="Threats detected" value={compact(report.threats)} delta={17} icon={ShieldAlert} tone="critical" />
        <StatCard label="Blocked requests" value={compact(report.blocked)} delta={6} icon={ShieldBan} tone="primary" />
        <StatCard label="p95 latency" value={`${report.p95}ms`} delta={-4} icon={Timer} />
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-2">
        <ChartFrame title="Traffic vs threats" subtitle={`${report.label} window`} height={280}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ left: -18, right: 6 }}>
              <defs>
                <linearGradient id="aReq" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="date" {...axis} />
              <YAxis {...axis} tickFormatter={compact} />
              <Tooltip {...tip} />
              <Area type="monotone" dataKey="requests" stroke="var(--color-chart-1)" fill="url(#aReq)" strokeWidth={2} />
              <Line type="monotone" dataKey="threats" stroke="var(--color-chart-4)" dot={false} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartFrame>

        <ChartFrame title="Hourly load profile" subtitle="Requests and error responses" height={280}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={requestsPerHour} margin={{ left: -20, right: 6 }}>
              <CartesianGrid stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="hour" {...axis} interval={3} />
              <YAxis {...axis} tickFormatter={compact} />
              <Tooltip {...tip} />
              <Bar dataKey="requests" fill="var(--color-chart-2)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="errors" fill="var(--color-chart-4)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>

        <ChartFrame title="Severity mix over time" subtitle="Detections by severity" height={260}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={threatTimeline} margin={{ left: -24, right: 6 }}>
              <CartesianGrid stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="hour" {...axis} interval={3} />
              <YAxis {...axis} />
              <Tooltip {...tip} />
              <Bar dataKey="low" stackId="a" fill="var(--color-chart-2)" />
              <Bar dataKey="medium" stackId="a" fill="var(--color-chart-5)" />
              <Bar dataKey="high" stackId="a" fill="var(--color-chart-1)" />
              <Bar dataKey="critical" stackId="a" fill="var(--color-chart-4)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>

        <ChartFrame title="Latency percentiles" subtitle="Milliseconds" height={260}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={responseTimeSeries} margin={{ left: -22, right: 6 }}>
              <CartesianGrid stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="hour" {...axis} interval={4} />
              <YAxis {...axis} />
              <Tooltip {...tip} />
              <Line type="monotone" dataKey="p50" stroke="var(--color-chart-3)" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="p95" stroke="var(--color-chart-1)" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="p99" stroke="var(--color-chart-4)" dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
      </div>

      <section className="panel mt-3 overflow-hidden">
        <header className="border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold">Endpoint breakdown</h3>
        </header>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Endpoint</TableHead>
              <TableHead>Requests</TableHead>
              <TableHead>p95 latency</TableHead>
              <TableHead className="text-right">Share of traffic</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {topApis.map((a) => {
              const total = topApis.reduce((s, x) => s + x.requests, 0);
              return (
                <TableRow key={a.endpoint}>
                  <TableCell className="num text-xs">{a.endpoint}</TableCell>
                  <TableCell className="num text-xs">{compact(a.requests)}</TableCell>
                  <TableCell className="num text-xs">{a.p95}ms</TableCell>
                  <TableCell className="num text-right text-xs">{((a.requests / total) * 100).toFixed(1)}%</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </section>
    </ConsoleLayout>
  );
}
