/**
 * Service layer. Frontend-only build: these resolve from the deterministic mock
 * dataset. Replace each body with an axios call to the FastAPI backend and the
 * rest of the UI keeps working unchanged.
 */
import * as db from "@/lib/mock-data";

const latency = <T,>(value: T, ms = 120) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

export const monitoringService = {
  getOverview: () => latency(db.overview),
  getRequests: () => latency(db.apiLogs),
  getAlerts: () => latency(db.alerts),
  getThreats: () => latency(db.threats),
  getBlockedIps: () => latency(db.blockedIps),
  getLogs: () => latency(db.logs),
  getUsers: () => latency(db.users),
  getTokens: () => latency(db.tokens),
  getRateLimits: () => latency(db.rateLimitPolicies),
  getMlSettings: () => latency(db.mlSettings),
};

export const analyticsService = {
  trafficTrend: () => latency(db.trafficTrend),
  requestsPerHour: () => latency(db.requestsPerHour),
  threatDistribution: () => latency(db.threatDistribution),
  statusDistribution: () => latency(db.statusDistribution),
  topApis: () => latency(db.topApis),
  topClients: () => latency(db.topClients),
  responseTime: () => latency(db.responseTimeSeries),
  threatTimeline: () => latency(db.threatTimeline),
};

/** CSV export used by the analytics + logs pages. */
export function toCsv(rows: Array<Record<string, unknown>>) {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]!);
  const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))].join("\n");
}

export function downloadFile(name: string, content: string, type = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
