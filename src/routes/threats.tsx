import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BrainCircuit, Radar } from "lucide-react";
import {
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { ConsoleLayout, PageHeader } from "@/layouts/console-layout";
import { ChartFrame } from "@/components/chart-frame";
import { Pill, VerdictBadge } from "@/components/badges";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatTime, mlSettings, threats } from "@/lib/mock-data";

export const Route = createFileRoute("/threats")({
  head: () => ({
    meta: [
      { title: "Threat Detection Engine — Sentinel" },
      {
        name: "description",
        content:
          "Isolation Forest anomaly scoring over request rate, failed requests, latency, login attempts, token failures and geo-IP changes.",
      },
      { property: "og:title", content: "Threat Detection Engine — Sentinel" },
      { property: "og:description", content: "Per-request anomaly verdicts with confidence scores and feature attribution." },
    ],
  }),
  component: Threats,
});

const axis = { stroke: "var(--color-muted-foreground)", fontSize: 11, tickLine: false, axisLine: false } as const;

function Threats() {
  const [filter, setFilter] = useState("all");

  const rows = useMemo(
    () => threats.filter((t) => (filter === "all" ? true : t.verdict === filter)),
    [filter],
  );

  const scatter = threats.map((t) => ({
    rpm: t.features.requestsPerMinute,
    failed: t.features.failedRequests,
    confidence: t.confidence * 100,
    verdict: t.verdict,
  }));

  const suspicious = threats.filter((t) => t.verdict === "suspicious").length;

  return (
    <ConsoleLayout>
      <PageHeader
        title="Threat detection engine"
        description="Unsupervised anomaly detection over rolling traffic windows. Each request batch is scored and labelled normal or suspicious with a confidence value."
        actions={
          <>
            <Pill tone="neutral">{mlSettings.model}</Pill>
            <Pill tone="critical">{suspicious} suspicious</Pill>
          </>
        }
      />

      <div className="grid gap-3 lg:grid-cols-[1fr_320px]">
        <ChartFrame
          title="Feature space — requests/min vs failed requests"
          subtitle="Bubble size encodes model confidence"
          height={320}
        >
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ left: -14, right: 10, top: 10, bottom: 4 }}>
              <CartesianGrid stroke="var(--color-border)" />
              <XAxis type="number" dataKey="rpm" name="req/min" {...axis} />
              <YAxis type="number" dataKey="failed" name="failed" {...axis} />
              <ZAxis type="number" dataKey="confidence" range={[30, 260]} />
              <Tooltip
                contentStyle={{
                  background: "var(--color-popover)",
                  border: "1px solid var(--color-border)",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Scatter data={scatter}>
                {scatter.map((p, i) => (
                  <Cell
                    key={i}
                    fill={p.verdict === "suspicious" ? "var(--color-chart-4)" : "var(--color-chart-3)"}
                    fillOpacity={0.65}
                  />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </ChartFrame>

        <section className="panel p-4">
          <div className="flex items-center gap-2">
            <BrainCircuit className="size-4 text-primary" />
            <h3 className="text-sm font-semibold">Model snapshot</h3>
          </div>
          <dl className="mt-3 space-y-2 text-xs">
            {[
              ["Estimators", String(mlSettings.estimators)],
              ["Contamination", String(mlSettings.contamination)],
              ["Training rows", mlSettings.trainingRows.toLocaleString("en-US")],
              ["Serialization", mlSettings.serialization],
              ["Last trained", formatTime(mlSettings.lastTrained)],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-2 border-b border-border pb-1.5">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="num font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 space-y-3">
            {(
              [
                ["Precision", mlSettings.precision],
                ["Recall", mlSettings.recall],
                ["F1 score", mlSettings.f1],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="num font-medium">{value.toFixed(2)}</span>
                </div>
                <Progress value={value * 100} />
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-md bg-muted p-3 text-xs text-muted-foreground">
            <Radar className="mt-0.5 size-3.5 shrink-0" />
            Scores above 0.65 are treated as suspicious and forwarded to the alert pipeline.
          </div>
        </section>
      </div>

      <Tabs value={filter} onValueChange={setFilter} className="mt-3">
        <TabsList>
          <TabsTrigger value="all">All predictions</TabsTrigger>
          <TabsTrigger value="suspicious">Suspicious</TabsTrigger>
          <TabsTrigger value="normal">Normal</TabsTrigger>
        </TabsList>
      </Tabs>

      <section className="panel mt-3 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Timestamp</TableHead>
              <TableHead>Source IP</TableHead>
              <TableHead>Endpoint</TableHead>
              <TableHead>req/min</TableHead>
              <TableHead>Failed</TableHead>
              <TableHead>Token fails</TableHead>
              <TableHead>Geo changes</TableHead>
              <TableHead>Model</TableHead>
              <TableHead>Confidence</TableHead>
              <TableHead className="text-right">Prediction</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.slice(0, 40).map((t) => (
              <TableRow key={t.id}>
                <TableCell className="num whitespace-nowrap text-xs text-muted-foreground">{formatTime(t.ts)}</TableCell>
                <TableCell className="num text-xs">{t.ip}</TableCell>
                <TableCell className="num text-xs">{t.endpoint}</TableCell>
                <TableCell className="num text-xs">{t.features.requestsPerMinute}</TableCell>
                <TableCell className="num text-xs">{t.features.failedRequests}</TableCell>
                <TableCell className="num text-xs">{t.features.tokenFailures}</TableCell>
                <TableCell className="num text-xs">{t.features.geoChanges}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{t.model}</TableCell>
                <TableCell className="num text-xs">{(t.confidence * 100).toFixed(1)}%</TableCell>
                <TableCell className="text-right">
                  <VerdictBadge verdict={t.verdict} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </ConsoleLayout>
  );
}
