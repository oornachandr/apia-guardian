import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { ConsoleLayout, PageHeader } from "@/layouts/console-layout";
import { Pill, StatusBadge, VerdictBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { apiLogs, formatTime, type ApiLog } from "@/lib/mock-data";
import { downloadFile, toCsv } from "@/services/monitoring";

export const Route = createFileRoute("/requests")({
  head: () => ({
    meta: [
      { title: "API Request Stream — Sentinel" },
      {
        name: "description",
        content:
          "Inspect captured API requests: endpoint, method, headers, body, status code, latency, client IP, device and token used.",
      },
      { property: "og:title", content: "API Request Stream — Sentinel" },
      { property: "og:description", content: "Full request-level telemetry for every monitored REST endpoint." },
    ],
  }),
  component: Requests,
});

function Requests() {
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("all");
  const [verdict, setVerdict] = useState("all");
  const [selected, setSelected] = useState<ApiLog | null>(null);

  const rows = useMemo(
    () =>
      apiLogs.filter((l) => {
        const q = query.trim().toLowerCase();
        const matchesQuery =
          q === "" ||
          l.endpoint.toLowerCase().includes(q) ||
          l.ip.includes(q) ||
          l.user.toLowerCase().includes(q) ||
          l.tokenId.includes(q);
        return matchesQuery && (method === "all" || l.method === method) && (verdict === "all" || l.verdict === verdict);
      }),
    [query, method, verdict],
  );

  return (
    <ConsoleLayout>
      <PageHeader
        title="API request stream"
        description="Every captured request with headers, payload metadata, response code, latency, client fingerprint and the token presented."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadFile(
                "sentinel-requests.csv",
                toCsv(
                  rows.map((r) => ({
                    timestamp: formatTime(r.ts),
                    method: r.method,
                    endpoint: r.endpoint,
                    status: r.status,
                    response_time_ms: r.responseTime,
                    ip: r.ip,
                    geo: r.geo,
                    user: r.user,
                    token: r.tokenId,
                    verdict: r.verdict,
                    score: r.score,
                  })),
                ),
              )
            }
          >
            <Download className="size-3.5" />
            Export CSV
          </Button>
        }
      />

      <div className="panel mb-3 flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search endpoint, IP, user or token…"
            className="pl-8"
            maxLength={80}
          />
        </div>
        <Select value={method} onValueChange={setMethod}>
          <SelectTrigger className="w-[130px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All methods</SelectItem>
            <SelectItem value="GET">GET</SelectItem>
            <SelectItem value="POST">POST</SelectItem>
            <SelectItem value="PATCH">PATCH</SelectItem>
          </SelectContent>
        </Select>
        <Select value={verdict} onValueChange={setVerdict}>
          <SelectTrigger className="w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All verdicts</SelectItem>
            <SelectItem value="normal">Normal</SelectItem>
            <SelectItem value="suspicious">Suspicious</SelectItem>
          </SelectContent>
        </Select>
        <Pill tone="neutral">{rows.length} rows</Pill>
      </div>

      <section className="panel overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Timestamp</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Endpoint</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Latency</TableHead>
              <TableHead>Client IP</TableHead>
              <TableHead>Device</TableHead>
              <TableHead>Token</TableHead>
              <TableHead className="text-right">Verdict</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.slice(0, 60).map((l) => (
              <TableRow key={l.id} className="cursor-pointer" onClick={() => setSelected(l)}>
                <TableCell className="num whitespace-nowrap text-xs text-muted-foreground">{formatTime(l.ts)}</TableCell>
                <TableCell className="num text-xs">{l.method}</TableCell>
                <TableCell className="num text-xs">{l.endpoint}</TableCell>
                <TableCell>
                  <StatusBadge code={l.status} />
                </TableCell>
                <TableCell className="num text-xs">{l.responseTime}ms</TableCell>
                <TableCell className="num text-xs">{l.ip}</TableCell>
                <TableCell className="max-w-[150px] truncate text-xs text-muted-foreground">{l.device}</TableCell>
                <TableCell className="num text-xs text-muted-foreground">{l.tokenId}</TableCell>
                <TableCell className="text-right">
                  <VerdictBadge verdict={l.verdict} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <Sheet open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {selected ? (
            <>
              <SheetHeader>
                <SheetTitle className="num text-base">
                  {selected.method} {selected.endpoint}
                </SheetTitle>
                <SheetDescription>{formatTime(selected.ts)}</SheetDescription>
              </SheetHeader>
              <div className="space-y-4 px-4 pb-6 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  {[
                    ["Status", String(selected.status)],
                    ["Response time", `${selected.responseTime} ms`],
                    ["Client IP", selected.ip],
                    ["Geo", selected.geo],
                    ["User", selected.user],
                    ["Token", selected.tokenId],
                    ["Anomaly score", selected.score.toFixed(3)],
                    ["Verdict", selected.verdict],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-md border border-border p-2.5">
                      <p className="text-[11px] uppercase text-muted-foreground">{k}</p>
                      <p className="num mt-0.5 font-medium">{v}</p>
                    </div>
                  ))}
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase text-muted-foreground">Request headers</p>
                  <pre className="num overflow-x-auto rounded-md bg-muted p-3 leading-relaxed">
                    {JSON.stringify(selected.headers, null, 2)}
                  </pre>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase text-muted-foreground">Request body</p>
                  <pre className="num overflow-x-auto rounded-md bg-muted p-3">{selected.requestBody}</pre>
                </div>
                <p className="text-muted-foreground">
                  Sensitive values are redacted at capture time; only hashed token identifiers are persisted.
                </p>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </ConsoleLayout>
  );
}
