import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bell, BellRing, Check, Mail, Monitor } from "lucide-react";
import { toast } from "sonner";
import { ConsoleLayout, PageHeader } from "@/layouts/console-layout";
import { Pill, SeverityBadge, StateBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { alerts as seedAlerts, formatTime, relativeTime, type Alert } from "@/lib/mock-data";

export const Route = createFileRoute("/alerts")({
  head: () => ({
    meta: [
      { title: "Alert Management — Sentinel" },
      {
        name: "description",
        content:
          "Triage low, medium, high and critical API security alerts with dashboard, email and web notification channels.",
      },
      { property: "og:title", content: "Alert Management — Sentinel" },
      { property: "og:description", content: "Acknowledge and resolve API security alerts by severity." },
    ],
  }),
  component: Alerts,
});

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 } as const;

function Alerts() {
  const [items, setItems] = useState<Alert[]>(seedAlerts);
  const [tab, setTab] = useState("open");
  const [channels, setChannels] = useState({ dashboard: true, email: false, web: true });

  const counts = useMemo(
    () => ({
      critical: items.filter((a) => a.severity === "critical").length,
      high: items.filter((a) => a.severity === "high").length,
      medium: items.filter((a) => a.severity === "medium").length,
      low: items.filter((a) => a.severity === "low").length,
    }),
    [items],
  );

  const visible = useMemo(
    () =>
      items
        .filter((a) => (tab === "all" ? true : a.status === tab))
        .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.ts - a.ts),
    [items, tab],
  );

  const setStatus = (id: string, status: Alert["status"]) => {
    setItems((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    toast.success(`Alert ${status}`);
  };

  return (
    <ConsoleLayout>
      <PageHeader
        title="Alert management"
        description="Alerts raised by the rate limiter, token inspector and anomaly engine, ranked by severity."
        actions={
          <>
            <Pill tone="critical">{counts.critical} critical</Pill>
            <Pill tone="high">{counts.high} high</Pill>
            <Pill tone="medium">{counts.medium} medium</Pill>
            <Pill tone="low">{counts.low} low</Pill>
          </>
        }
      />

      <div className="grid gap-3 lg:grid-cols-[1fr_280px]">
        <div>
          <Tabs value={tab} onValueChange={setTab} className="mb-3">
            <TabsList>
              <TabsTrigger value="open">Open</TabsTrigger>
              <TabsTrigger value="acknowledged">Acknowledged</TabsTrigger>
              <TabsTrigger value="resolved">Resolved</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>
          </Tabs>

          <ul className="space-y-2">
            {visible.map((a) => (
              <li key={a.id} className="panel p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-muted">
                    <BellRing className="size-4 text-primary" />
                  </span>
                  <div className="min-w-[220px] flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={a.severity} />
                      <Pill tone="neutral">{a.category}</Pill>
                      <StateBadge state={a.status} />
                    </div>
                    <h3 className="mt-2 text-sm font-semibold">{a.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{a.detail}</p>
                    <p className="num mt-2 text-[11px] text-muted-foreground">
                      {a.source} → {a.endpoint} · {formatTime(a.ts)} · {relativeTime(a.ts)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {a.status === "open" ? (
                      <Button size="sm" variant="outline" onClick={() => setStatus(a.id, "acknowledged")}>
                        Acknowledge
                      </Button>
                    ) : null}
                    {a.status !== "resolved" ? (
                      <Button size="sm" onClick={() => setStatus(a.id, "resolved")}>
                        <Check className="size-3.5" />
                        Resolve
                      </Button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
            {visible.length === 0 ? (
              <li className="panel p-8 text-center text-sm text-muted-foreground">No alerts in this queue.</li>
            ) : null}
          </ul>
        </div>

        <aside className="panel h-fit p-4">
          <h3 className="text-sm font-semibold">Notification channels</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Delivery targets for newly raised alerts. Email delivery is a placeholder in this build.
          </p>
          <div className="mt-4 space-y-3">
            {(
              [
                ["dashboard", "Dashboard feed", Monitor],
                ["email", "Email digest (placeholder)", Mail],
                ["web", "Web notifications", Bell],
              ] as const
            ).map(([key, label, Icon]) => (
              <div key={key} className="flex items-center justify-between gap-3 rounded-md border border-border p-2.5">
                <Label htmlFor={key} className="flex items-center gap-2 text-xs font-medium">
                  <Icon className="size-3.5 text-muted-foreground" />
                  {label}
                </Label>
                <Switch
                  id={key}
                  checked={channels[key]}
                  onCheckedChange={(v) => {
                    setChannels((c) => ({ ...c, [key]: v }));
                    toast.info(`${label} ${v ? "enabled" : "disabled"}`);
                  }}
                />
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-md bg-muted p-3 text-xs text-muted-foreground">
            Escalation policy: critical alerts page on-call immediately, high alerts after 5 minutes unacknowledged.
          </div>
        </aside>
      </div>
    </ConsoleLayout>
  );
}
