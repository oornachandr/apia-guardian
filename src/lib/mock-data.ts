/**
 * Deterministic mock dataset for the Sentinel monitoring console.
 *
 * This is a frontend-only build: every collection below mirrors the shape a
 * FastAPI + MongoDB backend would return, so swapping in real HTTP calls means
 * replacing the loaders in `src/services/*` only.
 *
 * A seeded PRNG plus a fixed reference timestamp keeps SSR and client renders
 * byte-identical (no hydration mismatch).
 */

export const REFERENCE_TIME = new Date("2026-08-10T14:00:00.000Z").getTime();

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20260810);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]!;
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;

export type Severity = "low" | "medium" | "high" | "critical";
export type Role = "admin" | "analyst" | "user";
export type Verdict = "normal" | "suspicious";

export const ENDPOINTS = [
  { path: "/api/users", method: "GET" },
  { path: "/api/login", method: "POST" },
  { path: "/api/register", method: "POST" },
  { path: "/api/products", method: "GET" },
  { path: "/api/payment", method: "POST" },
  { path: "/api/users/:id", method: "PATCH" },
  { path: "/api/orders", method: "GET" },
  { path: "/api/token/refresh", method: "POST" },
] as const;

const IPS = [
  "203.0.113.42",
  "198.51.100.7",
  "192.0.2.155",
  "203.0.113.201",
  "185.220.101.34",
  "45.133.1.88",
  "172.58.22.9",
  "91.219.238.12",
  "8.8.4.4",
  "102.89.44.171",
];

const GEOS = [
  "Mumbai, IN",
  "Frankfurt, DE",
  "Ashburn, US",
  "Singapore, SG",
  "São Paulo, BR",
  "Amsterdam, NL",
  "Lagos, NG",
  "Moscow, RU",
];

const DEVICES = [
  "Chrome 128 / macOS",
  "Firefox 129 / Windows",
  "curl/8.6.0",
  "python-requests/2.32",
  "Safari 17 / iOS",
  "Edge 127 / Windows",
  "Go-http-client/2.0",
];

const STATUS = [200, 200, 200, 201, 204, 301, 400, 401, 403, 404, 429, 500, 503];

export interface ApiLog {
  id: string;
  ts: number;
  endpoint: string;
  method: string;
  status: number;
  responseTime: number;
  ip: string;
  geo: string;
  device: string;
  user: string;
  tokenId: string;
  verdict: Verdict;
  score: number;
  requestBody: string;
  headers: Record<string, string>;
}

export interface Alert {
  id: string;
  ts: number;
  title: string;
  category: "rate-limit" | "token-misuse" | "anomaly" | "auth" | "injection";
  severity: Severity;
  source: string;
  endpoint: string;
  status: "open" | "acknowledged" | "resolved";
  detail: string;
}

export interface Threat {
  id: string;
  ts: number;
  ip: string;
  endpoint: string;
  verdict: Verdict;
  confidence: number;
  model: "isolation-forest" | "local-outlier-factor";
  features: { requestsPerMinute: number; failedRequests: number; responseTime: number; tokenFailures: number; loginAttempts: number; geoChanges: number };
}

export interface BlockedIp {
  id: string;
  ip: string;
  geo: string;
  reason: string;
  hits: number;
  blockedAt: number;
  expiresAt: number;
  permanent: boolean;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: "active" | "suspended";
  lastSeen: number;
  mfa: boolean;
  requests: number;
}

export interface TokenRecord {
  id: string;
  subject: string;
  issuedAt: number;
  expiresAt: number;
  ips: string[];
  state: "active" | "expired" | "revoked" | "blacklisted";
  uses: number;
}

export interface LogEntry {
  id: string;
  ts: number;
  channel: "security" | "audit" | "api" | "auth";
  severity: Severity;
  actor: string;
  ip: string;
  message: string;
}

const NAMES = [
  "Aarav Menon",
  "Diya Kapoor",
  "Rohan Iyer",
  "Sara Fernandes",
  "Kabir Anand",
  "Meera Joshi",
  "Vikram Rao",
  "Ishita Bose",
  "Neel Bhatt",
  "Tara Chandra",
];

export const users: UserAccount[] = NAMES.map((name, i) => ({
  id: `usr_${(1001 + i).toString(36)}`,
  name,
  email: `${name.toLowerCase().split(" ")[0]}@sentinel.dev`,
  role: i === 0 ? "admin" : i < 3 ? "analyst" : "user",
  status: i === 8 ? "suspended" : "active",
  lastSeen: REFERENCE_TIME - int(2, 5000) * 60_000,
  mfa: i % 3 !== 1,
  requests: int(420, 48_000),
}));

export const apiLogs: ApiLog[] = Array.from({ length: 180 }, (_, i) => {
  const ep = pick(ENDPOINTS);
  const status = pick(STATUS);
  const suspicious = status === 429 || status === 401 ? rand() > 0.35 : rand() > 0.88;
  return {
    id: `req_${(900000 - i).toString(36)}`,
    ts: REFERENCE_TIME - i * int(20_000, 90_000),
    endpoint: ep.path,
    method: ep.method,
    status,
    responseTime: int(18, 1400),
    ip: pick(IPS),
    geo: pick(GEOS),
    device: pick(DEVICES),
    user: pick(users).email,
    tokenId: `jwt_${int(1000, 9999)}`,
    verdict: suspicious ? "suspicious" : "normal",
    score: Number((suspicious ? 0.62 + rand() * 0.37 : rand() * 0.45).toFixed(3)),
    requestBody: ep.method === "GET" ? "—" : `{"email":"***","payload":${int(1, 9)}}`,
    headers: {
      "content-type": "application/json",
      "user-agent": pick(DEVICES),
      authorization: "Bearer ***redacted***",
      "x-forwarded-for": pick(IPS),
    },
  };
});

const ALERT_TEMPLATES: Array<Pick<Alert, "title" | "category" | "severity" | "detail">> = [
  { title: "Rate limit exceeded — 812 req/min", category: "rate-limit", severity: "critical", detail: "Client burst 812 requests in 60s against /api/login. Threshold 120/min. IP auto-blocked for 24h." },
  { title: "Brute force pattern on /api/login", category: "auth", severity: "high", detail: "43 consecutive 401 responses from a single client with rotating user agents." },
  { title: "Same JWT used from 6 IP addresses", category: "token-misuse", severity: "critical", detail: "Token jwt_4417 presented from 6 distinct IPs across 3 regions within 4 minutes." },
  { title: "Expired token replayed", category: "token-misuse", severity: "medium", detail: "Expired access token replayed 11 times; refresh flow not invoked." },
  { title: "Isolation Forest flagged traffic burst", category: "anomaly", severity: "high", detail: "Anomaly score 0.94 driven by requests/min and token failure features." },
  { title: "SQL-like payload rejected", category: "injection", severity: "medium", detail: "Input validation rejected \"' OR 1=1 --\" in the search parameter." },
  { title: "Invalid JWT signature", category: "token-misuse", severity: "high", detail: "Signature verification failed — key ID does not match the active signing key." },
  { title: "Unusual geography change", category: "anomaly", severity: "low", detail: "Session moved between Singapore and Frankfurt in under 90 seconds." },
  { title: "DDoS-like distributed spike", category: "rate-limit", severity: "critical", detail: "Traffic from 214 unique IPs in /24 range peaked at 18k req/min." },
  { title: "Blacklisted token reuse attempt", category: "token-misuse", severity: "medium", detail: "Revoked token presented after logout; request denied." },
];

export const alerts: Alert[] = Array.from({ length: 42 }, (_, i) => {
  const t = ALERT_TEMPLATES[i % ALERT_TEMPLATES.length]!;
  return {
    id: `alr_${(7000 + i).toString(36)}`,
    ts: REFERENCE_TIME - i * int(6, 55) * 60_000,
    ...t,
    source: pick(IPS),
    endpoint: pick(ENDPOINTS).path,
    status: i < 6 ? "open" : i < 16 ? "acknowledged" : "resolved",
  };
});

export const threats: Threat[] = Array.from({ length: 60 }, (_, i) => {
  const suspicious = i % 3 !== 0;
  return {
    id: `thr_${(5000 + i).toString(36)}`,
    ts: REFERENCE_TIME - i * int(8, 40) * 60_000,
    ip: pick(IPS),
    endpoint: pick(ENDPOINTS).path,
    verdict: suspicious ? "suspicious" : "normal",
    confidence: Number((suspicious ? 0.68 + rand() * 0.31 : 0.5 + rand() * 0.3).toFixed(3)),
    model: i % 7 === 0 ? "local-outlier-factor" : "isolation-forest",
    features: {
      requestsPerMinute: int(4, 900),
      failedRequests: int(0, 120),
      responseTime: int(20, 1500),
      tokenFailures: int(0, 40),
      loginAttempts: int(0, 60),
      geoChanges: int(0, 5),
    },
  };
});

export const blockedIps: BlockedIp[] = IPS.slice(0, 8).map((ip, i) => ({
  id: `blk_${(300 + i).toString(36)}`,
  ip,
  geo: pick(GEOS),
  reason: pick([
    "Rate limit: 812 req/min",
    "Brute force on /api/login",
    "Token reuse across 6 IPs",
    "Anomaly score 0.96",
    "Distributed request flood",
  ]),
  hits: int(140, 9400),
  blockedAt: REFERENCE_TIME - i * int(30, 900) * 60_000,
  expiresAt: REFERENCE_TIME + int(1, 48) * 3_600_000,
  permanent: i % 4 === 0,
}));

export const tokens: TokenRecord[] = Array.from({ length: 24 }, (_, i) => ({
  id: `jwt_${1000 + i * 7}`,
  subject: pick(users).email,
  issuedAt: REFERENCE_TIME - int(10, 4000) * 60_000,
  expiresAt: REFERENCE_TIME + int(-600, 1400) * 60_000,
  ips: Array.from({ length: i % 5 === 0 ? int(3, 6) : int(1, 2) }, () => pick(IPS)),
  state: i % 9 === 0 ? "blacklisted" : i % 5 === 1 ? "expired" : i % 11 === 3 ? "revoked" : "active",
  uses: int(1, 480),
}));

const LOG_MESSAGES: Record<LogEntry["channel"], string[]> = {
  security: [
    "IP auto-blocked by rate limiter (window: 60s)",
    "Isolation Forest scored request batch as anomalous",
    "CSRF token mismatch — request rejected",
    "XSS payload sanitised in profile bio field",
  ],
  audit: [
    "Rate limit policy updated: 120 → 90 req/min",
    "User role changed analyst → admin",
    "ML retraining triggered manually",
    "Blocked IP removed from denylist",
  ],
  api: [
    "GET /api/products 200 in 42ms",
    "POST /api/payment 201 in 318ms",
    "GET /api/users 429 in 8ms",
    "POST /api/login 401 in 96ms",
  ],
  auth: [
    "Login succeeded (MFA verified)",
    "Login failed — invalid credentials",
    "Refresh token rotated",
    "Password reset requested",
  ],
};

const CHANNELS: LogEntry["channel"][] = ["security", "audit", "api", "auth"];
const SEVERITIES: Severity[] = ["low", "medium", "high", "critical"];

export const logs: LogEntry[] = Array.from({ length: 220 }, (_, i) => {
  const channel = CHANNELS[i % CHANNELS.length]!;
  return {
    id: `log_${(90000 - i).toString(36)}`,
    ts: REFERENCE_TIME - i * int(30_000, 400_000),
    channel,
    severity: pick(SEVERITIES),
    actor: pick(users).email,
    ip: pick(IPS),
    message: pick(LOG_MESSAGES[channel]),
  };
});

export const failedLogins = apiLogs
  .filter((l) => l.endpoint === "/api/login" && l.status === 401)
  .slice(0, 12);

/* ---------------------------------- series --------------------------------- */

export const trafficTrend = Array.from({ length: 30 }, (_, i) => {
  const d = new Date(REFERENCE_TIME - (29 - i) * 86_400_000);
  return {
    date: `${d.getUTCDate()}/${d.getUTCMonth() + 1}`,
    requests: int(38_000, 96_000),
    blocked: int(200, 3400),
    threats: int(10, 190),
  };
});

export const requestsPerHour = Array.from({ length: 24 }, (_, i) => ({
  hour: `${i.toString().padStart(2, "0")}:00`,
  requests: int(600, 5200),
  errors: int(10, 480),
}));

export const threatDistribution = [
  { name: "Rate limit abuse", value: 412 },
  { name: "Token misuse", value: 268 },
  { name: "Brute force", value: 191 },
  { name: "ML anomaly", value: 147 },
  { name: "Injection attempt", value: 64 },
];

export const statusDistribution = [
  { code: "2xx", count: 184_320 },
  { code: "3xx", count: 9_140 },
  { code: "4xx", count: 21_806 },
  { code: "429", count: 6_412 },
  { code: "5xx", count: 1_988 },
];

export const topApis = ENDPOINTS.map((e) => ({
  endpoint: e.path,
  requests: int(4_000, 62_000),
  p95: int(60, 940),
})).sort((a, b) => b.requests - a.requests);

export const topClients = IPS.slice(0, 7).map((ip, i) => ({
  ip,
  geo: GEOS[i % GEOS.length]!,
  requests: int(2_400, 41_000),
  threatScore: Number((rand() * 0.95).toFixed(2)),
})).sort((a, b) => b.requests - a.requests);

export const responseTimeSeries = Array.from({ length: 24 }, (_, i) => ({
  hour: `${i.toString().padStart(2, "0")}:00`,
  p50: int(30, 120),
  p95: int(140, 520),
  p99: int(420, 1300),
}));

export const threatTimeline = Array.from({ length: 24 }, (_, i) => ({
  hour: `${i.toString().padStart(2, "0")}:00`,
  low: int(0, 18),
  medium: int(0, 12),
  high: int(0, 8),
  critical: int(0, 4),
}));

export const overview = {
  totalApis: ENDPOINTS.length,
  totalRequests: 223_666,
  activeUsers: users.filter((u) => u.status === "active").length * 137,
  threatsDetected: threats.filter((t) => t.verdict === "suspicious").length * 21,
  blockedIps: blockedIps.length,
  todayRequests: requestsPerHour.reduce((a, b) => a + b.requests, 0),
};

export const rateLimitPolicies = [
  { id: "rl_global", scope: "Global", perMinute: 600, perHour: 18_000, perDay: 240_000, action: "throttle" },
  { id: "rl_login", scope: "/api/login", perMinute: 12, perHour: 120, perDay: 600, action: "block 24h" },
  { id: "rl_payment", scope: "/api/payment", perMinute: 30, perHour: 400, perDay: 2_000, action: "block 1h" },
  { id: "rl_public", scope: "/api/products", perMinute: 240, perHour: 6_000, perDay: 80_000, action: "throttle" },
];

export const mlSettings = {
  model: "IsolationForest",
  contamination: 0.06,
  estimators: 200,
  maxSamples: "auto",
  serialization: "joblib",
  lastTrained: REFERENCE_TIME - 5 * 3_600_000,
  trainingRows: 148_920,
  precision: 0.93,
  recall: 0.88,
  f1: 0.9,
  features: [
    "requests_per_minute",
    "failed_requests",
    "avg_response_time",
    "login_attempts",
    "status_code_entropy",
    "token_failures",
    "geo_ip_changes",
  ],
};

/* --------------------------------- helpers -------------------------------- */

export function formatTime(ts: number) {
  const d = new Date(ts);
  const p = (n: number) => n.toString().padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC`;
}

export function relativeTime(ts: number) {
  const diff = Math.max(0, REFERENCE_TIME - ts);
  const m = Math.round(diff / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function compact(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${n}`;
}
