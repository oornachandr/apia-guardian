import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ShieldBan, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConsoleLayout, PageHeader } from "@/layouts/console-layout";
import { Pill } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { blockedIps as seed, compact, formatTime, relativeTime, type BlockedIp } from "@/lib/mock-data";

export const Route = createFileRoute("/blocked-ips")({
  head: () => ({
    meta: [
      { title: "Blocked IPs — Sentinel" },
      {
        name: "description",
        content: "Denylist of client IPs auto-blocked for rate-limit abuse, brute force and anomalous traffic patterns.",
      },
      { property: "og:title", content: "Blocked IPs — Sentinel" },
      { property: "og:description", content: "Review, add and release automatically blocked client IP addresses." },
    ],
  }),
  component: Blocked,
});

const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;

function Blocked() {
  const [rows, setRows] = useState<BlockedIp[]>(seed);
  const [ip, setIp] = useState("");

  const add = () => {
    const value = ip.trim();
    if (!IPV4.test(value)) {
      toast.error("Enter a valid IPv4 address");
      return;
    }
    if (rows.some((r) => r.ip === value)) {
      toast.error("Address is already blocked");
      return;
    }
    setRows((prev) => [
      {
        id: `blk_manual_${prev.length}`,
        ip: value,
        geo: "Unknown",
        reason: "Manual block by administrator",
        hits: 0,
        blockedAt: Date.now(),
        expiresAt: Date.now() + 86_400_000,
        permanent: false,
      },
      ...prev,
    ]);
    setIp("");
    toast.success(`${value} blocked for 24h`);
  };

  return (
    <ConsoleLayout>
      <PageHeader
        title="Blocked IP addresses"
        description="Mitigation denylist. Entries are created automatically by the rate limiter and threat engine, or manually by an administrator."
        actions={<Pill tone="critical">{rows.length} active blocks</Pill>}
      />

      <div className="panel mb-3 flex flex-wrap items-center gap-2 p-3">
        <Input
          value={ip}
          onChange={(e) => setIp(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="203.0.113.42"
          className="num max-w-[220px]"
          maxLength={15}
          aria-label="IP address to block"
        />
        <Button size="sm" onClick={add}>
          <ShieldBan className="size-3.5" />
          Block address
        </Button>
        <p className="text-xs text-muted-foreground">Manual blocks default to a 24 hour TTL.</p>
      </div>

      <section className="panel overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>IP address</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Hits</TableHead>
              <TableHead>Blocked</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="num text-xs font-medium">{r.ip}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{r.geo}</TableCell>
                <TableCell className="text-xs">{r.reason}</TableCell>
                <TableCell className="num text-xs">{compact(r.hits)}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{relativeTime(r.blockedAt)}</TableCell>
                <TableCell className="text-xs">
                  {r.permanent ? <Pill tone="critical">permanent</Pill> : <span className="num text-muted-foreground">{formatTime(r.expiresAt)}</span>}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setRows((prev) => prev.filter((x) => x.id !== r.id));
                      toast.success(`${r.ip} released`);
                    }}
                  >
                    <Trash2 className="size-3.5" />
                    Release
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </ConsoleLayout>
  );
}
