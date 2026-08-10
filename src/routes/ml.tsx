import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { BrainCircuit, Database, Play, Save } from "lucide-react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ConsoleLayout, PageHeader } from "@/layouts/console-layout";
import { ChartFrame } from "@/components/chart-frame";
import { Pill } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { formatTime, mlSettings } from "@/lib/mock-data";

export const Route = createFileRoute("/ml")({
  head: () => ({
    meta: [
      { title: "Anomaly Model Settings — Sentinel" },
      {
        name: "description",
        content: "Configure the Isolation Forest anomaly detector: contamination, estimators, feature set and retraining schedule.",
      },
      { property: "og:title", content: "Anomaly Model Settings — Sentinel" },
      { property: "og:description", content: "Tune and retrain the API anomaly detection model." },
    ],
  }),
  component: MlSettings,
});

const IMPORTANCE = [
  { feature: "requests_per_minute", weight: 0.29 },
  { feature: "token_failures", weight: 0.21 },
  { feature: "failed_requests", weight: 0.18 },
  { feature: "status_code_entropy", weight: 0.13 },
  { feature: "geo_ip_changes", weight: 0.09 },
  { feature: "login_attempts", weight: 0.06 },
  { feature: "avg_response_time", weight: 0.04 },
];

const axis = { stroke: "var(--color-muted-foreground)", fontSize: 11, tickLine: false, axisLine: false } as const;

function MlSettings() {
  const [contamination, setContamination] = useState(mlSettings.contamination * 100);
  const [estimators, setEstimators] = useState(mlSettings.estimators);
  const [threshold, setThreshold] = useState(65);
  const [lofEnabled, setLofEnabled] = useState(false);
  const [training, setTraining] = useState(false);

  const retrain = () => {
    setTraining(true);
    toast.info("Training job queued — generating synthetic dataset");
    setTimeout(() => {
      setTraining(false);
      toast.success("Model retrained and serialized to models/isolation_forest.joblib");
    }, 1600);
  };

  return (
    <ConsoleLayout>
      <PageHeader
        title="Anomaly model"
        description="Isolation Forest configuration, feature attribution and retraining controls. An optional Local Outlier Factor pass can run as a second opinion on borderline scores."
        actions={
          <>
            <Pill tone="neutral">joblib</Pill>
            <Pill tone="success">last trained {formatTime(mlSettings.lastTrained)}</Pill>
          </>
        }
      />

      <div className="grid gap-3 lg:grid-cols-[340px_1fr]">
        <section className="panel h-fit p-4">
          <div className="flex items-center gap-2">
            <BrainCircuit className="size-4 text-primary" />
            <h3 className="text-sm font-semibold">Hyperparameters</h3>
          </div>

          <div className="mt-4 space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <Label>Contamination</Label>
                <span className="num font-medium">{(contamination / 100).toFixed(3)}</span>
              </div>
              <Slider value={[contamination]} min={1} max={20} step={0.5} onValueChange={([v]) => setContamination(v ?? 6)} />
              <p className="mt-1.5 text-[11px] text-muted-foreground">Expected proportion of anomalous samples.</p>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <Label>Suspicious threshold</Label>
                <span className="num font-medium">{threshold}%</span>
              </div>
              <Slider value={[threshold]} min={40} max={95} step={1} onValueChange={([v]) => setThreshold(v ?? 65)} />
              <p className="mt-1.5 text-[11px] text-muted-foreground">Confidence above which an alert is raised.</p>
            </div>

            <div>
              <Label htmlFor="estimators" className="text-xs">
                n_estimators
              </Label>
              <Input
                id="estimators"
                type="number"
                min={50}
                max={1000}
                value={estimators}
                onChange={(e) => setEstimators(Number(e.target.value))}
                className="num mt-1.5"
              />
            </div>

            <div className="flex items-center justify-between rounded-md border border-border p-2.5">
              <Label htmlFor="lof" className="text-xs">
                Local Outlier Factor second pass
              </Label>
              <Switch id="lof" checked={lofEnabled} onCheckedChange={setLofEnabled} />
            </div>

            <div className="flex gap-2">
              <Button size="sm" className="flex-1" onClick={() => toast.success("Configuration saved")}>
                <Save className="size-3.5" />
                Save
              </Button>
              <Button size="sm" variant="outline" className="flex-1" disabled={training} onClick={retrain}>
                <Play className="size-3.5" />
                {training ? "Training…" : "Retrain"}
              </Button>
            </div>
          </div>
        </section>

        <div className="space-y-3">
          <ChartFrame title="Feature importance" subtitle="Contribution to anomaly scores" height={280}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={IMPORTANCE} layout="vertical" margin={{ left: 60, right: 16 }}>
                <CartesianGrid stroke="var(--color-border)" horizontal={false} />
                <XAxis type="number" {...axis} tickFormatter={(v: number) => `${Math.round(v * 100)}%`} />
                <YAxis type="category" dataKey="feature" {...axis} width={140} />
                <Tooltip
                  contentStyle={{ background: "var(--color-popover)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 12 }}
                />
                <Bar dataKey="weight" radius={[0, 3, 3, 0]}>
                  {IMPORTANCE.map((f, i) => (
                    <Cell key={f.feature} fill={i < 3 ? "var(--color-chart-1)" : "var(--color-chart-2)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartFrame>

          <section className="panel p-4">
            <div className="flex items-center gap-2">
              <Database className="size-4 text-primary" />
              <h3 className="text-sm font-semibold">Training pipeline</h3>
            </div>
            <ol className="mt-3 space-y-2 text-xs">
              {[
                ["generate_dataset.py", "Builds a labelled synthetic traffic dataset from captured request windows."],
                ["train_model.py", "Fits IsolationForest over the feature matrix and writes metrics."],
                ["model_loader.py", "Loads the serialized joblib artefact once at process start."],
                ["predict.py", "Scores live request windows and returns verdict + confidence."],
              ].map(([file, desc]) => (
                <li key={file} className="rounded-md border border-border p-2.5">
                  <p className="num font-medium">{file}</p>
                  <p className="mt-0.5 text-muted-foreground">{desc}</p>
                </li>
              ))}
            </ol>
            <div className="mt-3 rounded-md bg-muted p-3 text-xs text-muted-foreground">
              Feature vector: <span className="num">{mlSettings.features.join(", ")}</span>
            </div>
          </section>
        </div>
      </div>
    </ConsoleLayout>
  );
}
