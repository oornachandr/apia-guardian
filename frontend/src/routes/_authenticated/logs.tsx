import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { PageHeader } from "@/layouts/console-layout";
import { Pill, SeverityBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSecurityLogs } from "@/lib/queries";
import { downloadFile, toCsv } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/logs")({
  head: () => ({
    meta: [
      { title: "Security Logs — Sentinel" },
      { name: "description", content: "Search, filter and export the persisted security log stream produced by the API monitoring and detection pipeline." },
      { property: "og:title", content: "Security Logs — Sentinel" },
      { property: "og:description", content: "Searchable, exportable security log records." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LogsPage,
});

const SEVERITIES = ["all", "low", "medium", "high", "critical"] as const;

function LogsPage() {
  const { data, isLoading, isError, error } = useSecurityLogs(500);
  const [q, setQ] = useState("");
  const [severity, setSeverity] = useState<(typeof SEVERITIES)[number]>("all");

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data ?? []).filter((l) => {
      if (severity !== "all" && l.severity !== severity) return false;
      if (!term) return true;
      return [l.message, l.channel, l.actor, l.ip].filter(Boolean).some((v) => String(v).toLowerCase().includes(term));
    });
  }, [data, q, severity]);

  return (
    <>
      <PageHeader
        title="Security log explorer"
        description="Every pipeline decision writes a log line here. Filters run over real rows and the export contains exactly what you see."
        actions={
          <Button
            variant="outline"
            size="sm"
            disabled={rows.length === 0}
            onClick={() => downloadFile(`sentinel-logs-${Date.now()}.csv`, toCsv(rows as unknown as Array<Record<string, unknown>>))}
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
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search message, channel, actor, IP…" className="pl-8" maxLength={120} />
          </div>
          {SEVERITIES.map((s) => (
            <Button key={s} size="sm" variant={severity === s ? "default" : "outline"} onClick={() => setSeverity(s)}>
              {s}
            </Button>
          ))}
          <Pill tone="neutral">{rows.length} lines</Pill>
        </div>

        {isError ? <p className="mt-4 text-sm text-critical">Failed to load logs: {error.message}</p> : null}

        <div className="mt-4 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-xs text-muted-foreground">
                    {isLoading ? "Loading log records…" : "No log lines match this filter."}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="num whitespace-nowrap text-xs text-muted-foreground">
                      {new Date(l.occurred_at).toLocaleString()}
                    </TableCell>
                    <TableCell><SeverityBadge severity={l.severity} /></TableCell>
                    <TableCell className="text-xs">{l.channel}</TableCell>
                    <TableCell className="max-w-[420px] text-xs">{l.message}</TableCell>
                    <TableCell className="max-w-[160px] truncate text-xs text-muted-foreground">{l.actor ?? "system"}</TableCell>
                    <TableCell className="num text-xs">{l.ip ?? "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </>
  );
}
