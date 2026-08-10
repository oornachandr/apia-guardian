import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { ConsoleLayout, PageHeader } from "@/layouts/console-layout";
import { Pill, SeverityBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatTime, logs } from "@/lib/mock-data";
import { downloadFile, toCsv } from "@/services/monitoring";

export const Route = createFileRoute("/logs")({
  head: () => ({
    meta: [
      { title: "Security & Audit Logs — Sentinel" },
      {
        name: "description",
        content: "Search security, audit, API and authentication logs by date, user, endpoint, IP address and severity.",
      },
      { property: "og:title", content: "Security & Audit Logs — Sentinel" },
      { property: "og:description", content: "Unified, filterable log explorer across four telemetry channels." },
    ],
  }),
  component: Logs,
});

function Logs() {
  const [query, setQuery] = useState("");
  const [channel, setChannel] = useState("all");
  const [severity, setSeverity] = useState("all");
  const [date, setDate] = useState("");

  const rows = useMemo(
    () =>
      logs.filter((l) => {
        const q = query.trim().toLowerCase();
        const matchesQuery =
          q === "" || l.message.toLowerCase().includes(q) || l.actor.toLowerCase().includes(q) || l.ip.includes(q);
        const matchesDate = date === "" || new Date(l.ts).toISOString().slice(0, 10) === date;
        return (
          matchesQuery &&
          matchesDate &&
          (channel === "all" || l.channel === channel) &&
          (severity === "all" || l.severity === severity)
        );
      }),
    [query, channel, severity, date],
  );

  return (
    <ConsoleLayout>
      <PageHeader
        title="Log explorer"
        description="Immutable append-only log streams for security events, administrative audit trails, raw API access and authentication activity."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadFile(
                "sentinel-logs.csv",
                toCsv(rows.map((r) => ({ timestamp: formatTime(r.ts), channel: r.channel, severity: r.severity, actor: r.actor, ip: r.ip, message: r.message }))),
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
            placeholder="Search message, user or IP…"
            className="pl-8"
            maxLength={80}
          />
        </div>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-[150px]" aria-label="Filter by date" />
        <Select value={channel} onValueChange={setChannel}>
          <SelectTrigger className="w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All channels</SelectItem>
            <SelectItem value="security">Security</SelectItem>
            <SelectItem value="audit">Audit</SelectItem>
            <SelectItem value="api">API</SelectItem>
            <SelectItem value="auth">Authentication</SelectItem>
          </SelectContent>
        </Select>
        <Select value={severity} onValueChange={setSeverity}>
          <SelectTrigger className="w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All severities</SelectItem>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
          </SelectContent>
        </Select>
        <Pill tone="neutral">{rows.length} entries</Pill>
      </div>

      <section className="panel overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Timestamp</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Severity</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>IP</TableHead>
              <TableHead>Message</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.slice(0, 70).map((l) => (
              <TableRow key={l.id}>
                <TableCell className="num whitespace-nowrap text-xs text-muted-foreground">{formatTime(l.ts)}</TableCell>
                <TableCell>
                  <Pill tone="neutral">{l.channel}</Pill>
                </TableCell>
                <TableCell>
                  <SeverityBadge severity={l.severity} />
                </TableCell>
                <TableCell className="text-xs">{l.actor}</TableCell>
                <TableCell className="num text-xs text-muted-foreground">{l.ip}</TableCell>
                <TableCell className="text-xs">{l.message}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </ConsoleLayout>
  );
}
