import { requireStaff } from "@/lib/require-staff";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { FlaskConical, Play } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/layouts/console-layout";
import { Pill } from "@/components/badges";
import { Button } from "@/components/ui/button";

import { ingestTestEvent, runScenario } from "@/lib/monitoring.functions";

export const Route = createFileRoute("/_authenticated/test-lab")({
  beforeLoad: requireStaff,
  head: () => ({
    meta: [
      { title: "Security Test Lab — Sentinel" },
      {
        name: "description",
        content: "Generate real API traffic and attack scenarios that flow through the live detection pipeline.",
      },
      { property: "og:title", content: "Security Test Lab — Sentinel" },
      { property: "og:description", content: "Run attack scenarios against the live detection pipeline." },
    ],
  }),
  component: TestLab,
});

const SCENARIOS = [
  ["normal-traffic", "Normal traffic baseline"],
  ["rate-limit-flood", "Rate limit flood"],
  ["credential-stuffing", "Credential stuffing"],
  ["token-replay", "JWT replay / token misuse"],
  ["sql-injection", "Injection payloads"],
  ["latency-anomaly", "Latency anomaly"],
] as const;

function TestLab() {
  const scenario = useServerFn(runScenario);
  const single = useServerFn(ingestTestEvent);
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (name: (typeof SCENARIOS)[number][0]) => {
    setBusy(name);
    try {
      const res = await scenario({ data: { scenario: name } });
      toast.success(
        `${res.processed} events processed · ${res.suspicious} suspicious · ${res.alerts} alerts · ${res.blocks} blocks`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Scenario failed");
    } finally {
      setBusy(null);
    }
  };

  const sendOne = async () => {
    setBusy("single");
    try {
      const res = await single({
        data: {
          endpoint: "/api/login",
          method: "POST",
          statusCode: 401,
          responseTimeMs: 120,
          ip: "203.0.113.42",
          geo: "Mumbai, IN",
          userAgent: "curl/8.4.0",
          tokenValid: false,
          requestBody: `{"email":"admin' OR 1=1 --"}`,
        },
      });
      toast.success(`Verdict: ${res.verdict} (score ${res.score})`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Event failed");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Security test lab"
        description="Traffic generated here is persisted and scored by the same server-side detection pipeline as external ingestion, so dashboards update live."
        actions={<Pill tone="neutral">analyst or admin only</Pill>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SCENARIOS.map(([key, label]) => (
          <div key={key} className="panel flex flex-col gap-3 p-4">
            <span className="grid size-8 place-items-center rounded-md bg-muted">
              <FlaskConical className="size-4 text-primary" />
            </span>
            <h3 className="text-sm font-semibold">{label}</h3>
            <Button size="sm" disabled={busy !== null} onClick={() => void run(key)}>
              <Play className="size-3.5" />
              {busy === key ? "Running…" : "Run scenario"}
            </Button>
          </div>
        ))}
      </div>

      <div className="panel mt-3 flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h3 className="text-sm font-semibold">Single malicious request</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            POST /api/login with an injection payload, invalid token and automation user agent.
          </p>
        </div>
        <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => void sendOne()}>
          {busy === "single" ? "Sending…" : "Send event"}
        </Button>
      </div>
    </>
  );
}
