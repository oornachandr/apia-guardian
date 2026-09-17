/**
 * Model training / retraining for the Isolation Forest detector.
 *
 * Training data is the real request history stored in `api_requests`: rows are
 * grouped into per-IP one-minute windows and each window becomes one feature
 * vector — the same feature vector `processEvent` computes for a live request.
 * The fitted forest, its metrics and its feature importance are persisted in
 * `ml_models`, and `detection_settings.active_model_id` points at the model the
 * live pipeline uses.
 */
import type { Admin } from "./detection.server";
import {
  ML_FEATURES,
  featureImportance,
  quantile,
  scoreMatrix,
  toRow,
  trainIsolationForest,
  type IsolationForestModel,
} from "./isolation-forest";

const FEATURES: string[] = [...ML_FEATURES];

export function entropyOf(values: number[]): number {
  if (values.length === 0) return 0;
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let h = 0;
  for (const c of counts.values()) {
    const p = c / values.length;
    h -= p * Math.log2(p);
  }
  return Number(h.toFixed(3));
}

interface TrainingRow {
  features: Record<string, number>;
  suspicious: boolean;
}

/** Build per-IP / per-minute feature windows out of stored request history. */
export async function buildTrainingWindows(admin: Admin, limit = 8000): Promise<TrainingRow[]> {
  const { data, error } = await admin
    .from("api_requests")
    .select("occurred_at,ip,endpoint,status_code,response_time_ms,token_id,token_valid,verdict")
    .order("occurred_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  const rows = data ?? [];

  // token → distinct IPs / failures across the whole training set
  const tokenIps = new Map<string, Set<string>>();
  const tokenFailures = new Map<string, number>();
  for (const r of rows) {
    if (!r.token_id) continue;
    if (!tokenIps.has(r.token_id)) tokenIps.set(r.token_id, new Set());
    tokenIps.get(r.token_id)!.add(r.ip);
    if (r.token_valid === false) tokenFailures.set(r.token_id, (tokenFailures.get(r.token_id) ?? 0) + 1);
  }

  interface Bucket {
    statuses: number[];
    times: number[];
    logins: number;
    suspicious: boolean;
    tokens: Set<string>;
  }
  const buckets = new Map<string, Bucket>();

  for (const r of rows) {
    const minute = new Date(r.occurred_at).toISOString().slice(0, 16);
    const key = `${r.ip}|${minute}`;
    let b = buckets.get(key);
    if (!b) {
      b = { statuses: [], times: [], logins: 0, suspicious: false, tokens: new Set() };
      buckets.set(key, b);
    }
    b.statuses.push(r.status_code);
    b.times.push(r.response_time_ms);
    if ((r.status_code === 401 || r.status_code === 403) && /login|auth/i.test(r.endpoint)) b.logins += 1;
    if (r.verdict === "suspicious") b.suspicious = true;
    if (r.token_id) b.tokens.add(r.token_id);
  }

  const out: TrainingRow[] = [];
  for (const b of buckets.values()) {
    const requests = b.statuses.length;
    const failed = b.statuses.filter((s) => s >= 400).length;
    const avg = Math.round(b.times.reduce((a, c) => a + c, 0) / Math.max(1, b.times.length));
    let distinctIps = 1;
    let failures = 0;
    for (const t of b.tokens) {
      distinctIps = Math.max(distinctIps, tokenIps.get(t)?.size ?? 1);
      failures = Math.max(failures, tokenFailures.get(t) ?? 0);
    }
    out.push({
      suspicious: b.suspicious,
      features: {
        requests_per_minute: requests,
        failed_requests: failed,
        avg_response_time: avg,
        login_attempts: b.logins,
        status_code_entropy: entropyOf(b.statuses),
        token_failures: failures,
        distinct_ips_per_token: distinctIps,
      },
    });
  }
  return out;
}

export interface TrainingSummary {
  modelId: string;
  version: number;
  trainingSamples: number;
  scoreCutoff: number;
  trainingMs: number;
  metrics: Record<string, number>;
  featureImportance: Record<string, number>;
}

export async function trainAndActivate(
  admin: Admin,
  options: { nEstimators: number; sampleSize: number; contamination: number; trainedBy?: string | null },
): Promise<TrainingSummary> {
  const started = Date.now();
  const windows = await buildTrainingWindows(admin);
  if (windows.length < 20) {
    throw new Error(
      `Not enough request history to fit a model (${windows.length} windows, need 20). Generate traffic from the Security Test Lab or the ingestion endpoint first.`,
    );
  }

  const matrix = windows.map((w) => toRow(w.features, FEATURES));
  const model = trainIsolationForest(matrix, {
    nEstimators: options.nEstimators,
    sampleSize: options.sampleSize,
    features: FEATURES,
  });

  const scores = scoreMatrix(model, matrix);
  const cutoff = Number(quantile(scores, 1 - options.contamination).toFixed(4));
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const std = Math.sqrt(scores.reduce((a, b) => a + (b - mean) ** 2, 0) / scores.length);

  // Rule-engine verdicts act as weak labels so we can report agreement metrics.
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  scores.forEach((s, i) => {
    const flagged = s >= cutoff;
    const labelled = windows[i]!.suspicious;
    if (flagged && labelled) tp += 1;
    else if (flagged && !labelled) fp += 1;
    else if (!flagged && labelled) fn += 1;
    else tn += 1;
  });
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  const metrics: Record<string, number> = {
    training_windows: windows.length,
    anomalies_flagged: tp + fp,
    labelled_anomalies: tp + fn,
    mean_score: Number(mean.toFixed(4)),
    score_std: Number(std.toFixed(4)),
    max_score: Number(Math.max(...scores).toFixed(4)),
    min_score: Number(Math.min(...scores).toFixed(4)),
    precision: Number(precision.toFixed(3)),
    recall: Number(recall.toFixed(3)),
    f1: Number(f1.toFixed(3)),
    accuracy: Number(((tp + tn) / scores.length).toFixed(3)),
    tree_depth_limit: Math.ceil(Math.log2(Math.max(2, model.sampleSize))),
  };

  const { data: last } = await admin
    .from("ml_models")
    .select("version")
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const version = (last?.version ?? 0) + 1;
  const trainingMs = Date.now() - started;

  const { data: inserted, error: insertError } = await admin
    .from("ml_models")
    .insert({
      version,
      algorithm: "isolation-forest",
      n_estimators: model.nEstimators,
      sample_size: model.sampleSize,
      contamination: options.contamination,
      features: FEATURES,
      training_samples: windows.length,
      score_cutoff: cutoff,
      metrics,
      feature_importance: featureImportance(model),
      model: model as unknown as Record<string, unknown>,
      active: true,
      trained_by: options.trainedBy ?? null,
      training_ms: trainingMs,
    })
    .select("id,feature_importance")
    .single();
  if (insertError || !inserted) throw new Error(insertError?.message ?? "failed to persist model");

  await admin.from("ml_models").update({ active: false }).neq("id", inserted.id);
  await admin
    .from("detection_settings")
    .update({
      active_model_id: inserted.id,
      mode: "isolation-forest",
      algorithm: `Isolation Forest (${model.nEstimators} trees, ψ=${model.sampleSize})`,
      contamination: options.contamination,
      n_estimators: model.nEstimators,
      sample_size: model.sampleSize,
      last_trained_at: new Date().toISOString(),
    })
    .eq("id", "default");

  return {
    modelId: inserted.id,
    version,
    trainingSamples: windows.length,
    scoreCutoff: cutoff,
    trainingMs,
    metrics,
    featureImportance: featureImportance(model),
  };
}

/** Load the active forest for live scoring. */
export async function loadActiveModel(
  admin: Admin,
): Promise<{ id: string; version: number; cutoff: number; forest: IsolationForestModel } | null> {
  const { data } = await admin
    .from("ml_models")
    .select("id,version,score_cutoff,model,features")
    .eq("active", true)
    .order("trained_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const forest = data.model as unknown as IsolationForestModel;
  if (!forest?.trees?.length) return null;
  return { id: data.id, version: data.version, cutoff: Number(data.score_cutoff), forest };
}
