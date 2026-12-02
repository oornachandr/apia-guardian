/**
 * Isolation Forest — a real implementation (Liu, Ting & Zhou, 2008).
 *
 * Pure TypeScript so it runs in the same Worker runtime as the detection
 * pipeline: no Python, no native bindings, no external inference service.
 * A trained forest serializes to JSON and is stored in the `ml_models` table,
 * so scoring a live request only needs a database read.
 */

export const ML_FEATURES = [
  "requests_per_minute",
  "failed_requests",
  "avg_response_time",
  "login_attempts",
  "status_code_entropy",
  "token_failures",
  "distinct_ips_per_token",
] as const;

export type MlFeature = (typeof ML_FEATURES)[number];

/** Serialized node: internal nodes carry a split, leaves carry their size. */
export interface IsoNode {
  /** split feature index */
  f?: number;
  /** split value */
  v?: number;
  l?: IsoNode;
  r?: IsoNode;
  /** leaf size (number of training points that reached it) */
  n?: number;
}

export interface IsolationForestModel {
  algorithm: "isolation-forest";
  features: string[];
  sampleSize: number;
  nEstimators: number;
  trees: IsoNode[];
}

/** Deterministic PRNG (mulberry32) — training is reproducible for the report. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Average path length of an unsuccessful BST search over n points. */
export function harmonicPath(n: number): number {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  return 2 * (Math.log(n - 1) + 0.5772156649) - (2 * (n - 1)) / n;
}

function buildTree(
  rows: number[][],
  depth: number,
  maxDepth: number,
  random: () => number,
): IsoNode {
  if (depth >= maxDepth || rows.length <= 1) return { n: rows.length };

  const dims = rows[0]!.length;
  // Only split on features that actually vary in this partition.
  const candidates: number[] = [];
  for (let f = 0; f < dims; f += 1) {
    let min = Infinity;
    let max = -Infinity;
    for (const r of rows) {
      const v = r[f]!;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    if (max > min) candidates.push(f);
  }
  if (candidates.length === 0) return { n: rows.length };

  const f = candidates[Math.floor(random() * candidates.length)]!;
  let min = Infinity;
  let max = -Infinity;
  for (const r of rows) {
    const v = r[f]!;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const v = min + random() * (max - min);

  const left: number[][] = [];
  const right: number[][] = [];
  for (const r of rows) (r[f]! < v ? left : right).push(r);
  if (left.length === 0 || right.length === 0) return { n: rows.length };

  return {
    f,
    v,
    l: buildTree(left, depth + 1, maxDepth, random),
    r: buildTree(right, depth + 1, maxDepth, random),
  };
}

export interface TrainOptions {
  nEstimators?: number;
  sampleSize?: number;
  seed?: number;
  features?: string[];
}

export function trainIsolationForest(matrix: number[][], options: TrainOptions = {}): IsolationForestModel {
  const nEstimators = Math.max(10, Math.min(400, options.nEstimators ?? 120));
  const sampleSize = Math.max(8, Math.min(options.sampleSize ?? 256, matrix.length));
  const random = rng(options.seed ?? 42);
  const maxDepth = Math.ceil(Math.log2(Math.max(2, sampleSize)));

  const trees: IsoNode[] = [];
  for (let t = 0; t < nEstimators; t += 1) {
    const sample: number[][] = [];
    for (let i = 0; i < sampleSize; i += 1) {
      sample.push(matrix[Math.floor(random() * matrix.length)]!);
    }
    trees.push(buildTree(sample, 0, maxDepth, random));
  }

  return {
    algorithm: "isolation-forest",
    features: options.features ?? [...ML_FEATURES],
    sampleSize,
    nEstimators,
    trees,
  };
}

function pathLength(node: IsoNode, row: number[], depth = 0): number {
  if (node.f === undefined || node.v === undefined || !node.l || !node.r) {
    return depth + harmonicPath(node.n ?? 1);
  }
  return row[node.f]! < node.v
    ? pathLength(node.l, row, depth + 1)
    : pathLength(node.r, row, depth + 1);
}

/** Anomaly score in [0, 1]; > 0.5 means "more isolated than average". */
export function scoreOne(model: IsolationForestModel, row: number[]): number {
  if (model.trees.length === 0) return 0;
  let total = 0;
  for (const tree of model.trees) total += pathLength(tree, row);
  const avg = total / model.trees.length;
  const c = harmonicPath(model.sampleSize) || 1;
  return Number(Math.pow(2, -avg / c).toFixed(4));
}

export function scoreMatrix(model: IsolationForestModel, matrix: number[][]): number[] {
  return matrix.map((row) => scoreOne(model, row));
}

/** Fraction of splits made on each feature, weighted towards shallow splits. */
export function featureImportance(model: IsolationForestModel): Record<string, number> {
  const weights = new Array<number>(model.features.length).fill(0);
  const walk = (node: IsoNode, depth: number) => {
    if (node.f === undefined || !node.l || !node.r) return;
    weights[node.f] = (weights[node.f] ?? 0) + 1 / (depth + 1);
    walk(node.l, depth + 1);
    walk(node.r, depth + 1);
  };
  for (const tree of model.trees) walk(tree, 0);
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const out: Record<string, number> = {};
  model.features.forEach((name, i) => {
    out[name] = Number(((weights[i] ?? 0) / total).toFixed(4));
  });
  return out;
}

export function quantile(values: number[], q: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))));
  return sorted[idx]!;
}

export function toRow(features: Record<string, number>, order: string[]): number[] {
  return order.map((name) => Number(features[name] ?? 0));
}
