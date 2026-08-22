import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { PageHeader } from "@/layouts/console-layout";
import { StatusBadge, VerdictBadge, Pill } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useRequests, type ApiRequestRow } from "@/lib/queries";
import { downloadFile, relativeTime, toCsv } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/requests")({
  head: () => ({
    meta: [
      { title: "API Requests — Sentinel" },
      { name: "description", content: "Inspect every ingested API request event with status, latency, client IP, token metadata and detection verdict." },
      { property: "og:title", content: "API Requests — Sentinel" },
      { property: "og:description", content: "Stored API request stream with detection verdicts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RequestsPage,
});

function RequestsPage() {
  const { data, isLoading, isError, error } = useRequests(300);
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"all" | "suspicious" | "errors">("all");
  const [active, setActive] = useState<ApiRequestRow | null>(null);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data ?? []).filter((r) => {
      if (only === "suspicious" && r.verdict !== "suspicious") return false;
      if (only === "errors" && r.status_code < 400) return false;
      if (!term) return true;
      return [r.endpoint, r.ip, r.method, r.subject, r.token_id, r.user_agent]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term));
    });
  }, [data, q, only]);

  return (
    <>
      <PageHeader
        title="API request stream"
        description="Live rows from the api_requests table. Click any row to inspect the redacted headers, body sample and detector features."
        actions={
          <Button
            variant="outline"
            size="sm"
            disabled={rows.length === 0}
            onClick={() => downloadFile(`sentinel-requests-${Date.now()}.csv`, toCsv(rows as unknown as Array<Record<string, unknown>>))}
          >
            <Download className="size-3.5" />
            Export CSV
          </Button>
        }
      />

      <div className="panel p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search endpoint, IP, subject, token…"
              className="pl-8"
              maxLength={120}
            />
          </div>
          {(["all", "suspicious", "errors"] as const).map((k) => (
            <Button key={k} variant={only === k ? "default" : "outline"} size="sm" onClick={() => setOnly(k)}>
              {k}
            </Button>
          ))}
          <Pill tone="neutral">{rows.length} rows</Pill>
        </div>

        {isError ? <p className="mt-4 text-sm text-critical">Failed to load requests: {error.message}</p> : null}

        <div className="mt-4 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Endpoint</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Latency</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Score</TableHead>
                <TableHead>Verdict</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-xs text-muted-foreground">
                    {isLoading ? "Loading request events…" : "No matching request events."}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.id} className="cursor-pointer" onClick={() => setActive(r)}>
                    <TableCell className="num whitespace-nowrap text-xs text-muted-foreground">{relativeTime(r.occurred_at)}</TableCell>
                    <TableCell className="max-w-[260px] truncate text-xs">
                      <span className="num text-muted-foreground">{r.method}</span> {r.endpoint}
                    </TableCell>
                    <TableCell><StatusBadge code={r.status_code} /></TableCell>
                    <TableCell className="num text-xs">{r.response_time_ms} ms</TableCell>
                    <TableCell className="num text-xs">{r.ip}</TableCell>
                    <TableCell className="max-w-[160px] truncate text-xs text-muted-foreground">{r.subject ?? "—"}</TableCell>
                    <TableCell className="num text-xs">{Number(r.anomaly_score).toFixed(2)}</TableCell>
                    <TableCell><VerdictBadge verdict={r.verdict} /></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <Sheet open={Boolean(active)} onOpenChange={(o) => !o && setActive(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {active ? (
            <>
              <SheetHeader>
                <SheetTitle className="text-sm">
                  {active.method} {active.endpoint}
                </SheetTitle>
                <SheetDescription className="text-xs">
                  {new Date(active.occurred_at).toLocaleString()} · detector {active.detector}
                </SheetDescription>
              </SheetHeader>
              <div className="mt-4 space-y-4 px-4 pb-6 text-xs">
                <dl className="grid grid-cols-2 gap-2">
                  {[
                    ["Status", String(active.status_code)],
                    ["Latency", `${active.response_time_ms} ms`],
                    ["Client IP", active.ip],
                    ["Geo", active.geo ?? "—"],
                    ["Subject", active.subject ?? "—"],
                    ["Token", active.token_id ?? "—"],
                    ["Token valid", active.token_valid === null ? "—" : String(active.token_valid)],
                    ["Anomaly score", Number(active.anomaly_score).toFixed(3)],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-md border border-border p-2">
                      <dt className="text-[10px] uppercase text-muted-foreground">{k}</dt>
                      <dd className="num mt-0.5">{v}</dd>
                    </div>
                  ))}
                </dl>
                <div>
                  <p className="mb-1 text-[10px] uppercase text-muted-foreground">User agent</p>
                  <p className="rounded-md border border-border p-2">{active.user_agent ?? "—"}</p>
                </div>
                <div>
                  <p className="mb-1 text-[10px] uppercase text-muted-foreground">Headers (redacted at ingest)</p>
                  <pre className="num overflow-x-auto rounded-md border border-border bg-muted/40 p-2">
                    {JSON.stringify(active.headers, null, 2)}
                  </pre>
                </div>
                <div>
                  <p className="mb-1 text-[10px] uppercase text-muted-foreground">Body sample</p>
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded-md border border-border bg-muted/40 p-2">
                    {active.request_body ?? "—"}
                  </pre>
                </div>
                <div>
                  <p className="mb-1 text-[10px] uppercase text-muted-foreground">Detector metadata</p>
                  <pre className="num overflow-x-auto rounded-md border border-border bg-muted/40 p-2">
                    {JSON.stringify(active.metadata, null, 2)}
                  </pre>
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}
