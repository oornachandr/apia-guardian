import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { PageHeader } from "@/layouts/console-layout";
import { Pill, VerdictBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useThreats, useDetectionSettings } from "@/lib/queries";
import { downloadFile, relativeTime, toCsv } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/threats")({
  head: () => ({
    meta: [
      { title: "Threat Engine — Sentinel" },
      { name: "description", content: "Persisted detection results with anomaly score, feature vector and human-readable reasons for every scored API request." },
      { property: "og:title", content: "Threat Engine — Sentinel" },
      { property: "og:description", content: "Anomaly scores, features and explanations per request." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ThreatsPage,
});

function ThreatsPage() {
  const { data, isLoading, isError, error } = useThreats(300);
  const settings = useDetectionSettings();
  const [q, setQ] = useState("");
  const [onlySuspicious, setOnlySuspicious] = useState(true);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data ?? []).filter((t) => {
      if (onlySuspicious && t.verdict !== "suspicious") return false;
      if (!term) return true;
      return [t.ip, t.endpoint, t.detector, ...(t.reasons ?? [])]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term));
    });
  }, [data, q, onlySuspicious]);

  const mode = settings.data?.mode ?? "rule-based";

  return (
    <>
      <PageHeader
        title="Threat engine results"
        description="Each row is the detector output stored alongside the request it scored. Scores, features and reasons come from the server-side pipeline."
        actions={
          <>
            <Pill tone={mode === "rule-based" ? "medium" : "high"}>
              {mode === "rule-based" ? "Rule-based (no ML service attached)" : "External ML service"}
            </Pill>
            <Button
              variant="outline"
              size="sm"
              disabled={rows.length === 0}
              onClick={() => downloadFile(`sentinel-threats-${Date.now()}.csv`, toCsv(rows as unknown as Array<Record<string, unknown>>))}
            >
              <Download className="size-3.5" />
              Export CSV
            </Button>
          </>
        }
      />

      <div className="panel p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search IP, endpoint, reason…" className="max-w-xs" maxLength={120} />
          <Button variant={onlySuspicious ? "default" : "outline"} size="sm" onClick={() => setOnlySuspicious((v) => !v)}>
            {onlySuspicious ? "Suspicious only" : "All verdicts"}
          </Button>
          <Pill tone="neutral">{rows.length} results</Pill>
        </div>

        {isError ? <p className="mt-4 text-sm text-critical">Failed to load threats: {error.message}</p> : null}

        <div className="mt-4 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Endpoint</TableHead>
                <TableHead>Confidence</TableHead>
                <TableHead>Detector</TableHead>
                <TableHead>Reasons</TableHead>
                <TableHead>Verdict</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-xs text-muted-foreground">
                    {isLoading ? "Loading detector output…" : "No scored events match this filter."}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="num whitespace-nowrap text-xs text-muted-foreground">{relativeTime(t.occurred_at)}</TableCell>
                    <TableCell className="num text-xs">{t.ip}</TableCell>
                    <TableCell className="max-w-[220px] truncate text-xs">{t.endpoint ?? "—"}</TableCell>
                    <TableCell className="num text-xs">{Number(t.confidence).toFixed(3)}</TableCell>
                    <TableCell className="text-xs">
                      <Pill tone={t.is_ml ? "high" : "neutral"}>{t.is_ml ? "ML" : "rules"}</Pill>{" "}
                      <span className="text-muted-foreground">{t.detector}</span>
                    </TableCell>
                    <TableCell className="max-w-[320px] text-xs text-muted-foreground">
                      {(t.reasons ?? []).join(" · ") || "—"}
                    </TableCell>
                    <TableCell><VerdictBadge verdict={t.verdict} /></TableCell>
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
