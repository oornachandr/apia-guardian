-- =========================================================
-- Sentinel: Secure API Monitoring & Threat Detection
-- =========================================================

CREATE TYPE public.app_role AS ENUM ('admin', 'analyst', 'user');
CREATE TYPE public.severity_level AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE public.verdict_type AS ENUM ('normal', 'suspicious');
CREATE TYPE public.alert_status AS ENUM ('open', 'acknowledged', 'resolved');
CREATE TYPE public.token_state AS ENUM ('active', 'expired', 'revoked', 'blacklisted');

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- ------------------------- profiles -------------------------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ------------------------ user_roles ------------------------
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('admin', 'analyst')
  );
$$;

CREATE POLICY "profiles_select_all" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "user_roles_select" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- ----------------------- api_requests -----------------------
CREATE TABLE public.api_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  endpoint TEXT NOT NULL,
  method TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  response_time_ms INTEGER NOT NULL DEFAULT 0,
  ip TEXT NOT NULL,
  geo TEXT,
  user_agent TEXT,
  subject TEXT,
  token_id TEXT,
  token_valid BOOLEAN,
  verdict public.verdict_type NOT NULL DEFAULT 'normal',
  anomaly_score NUMERIC(5,4) NOT NULL DEFAULT 0,
  detector TEXT NOT NULL DEFAULT 'rule-based',
  request_body TEXT,
  headers JSONB NOT NULL DEFAULT '{}'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_api_requests_occurred_at ON public.api_requests (occurred_at DESC);
CREATE INDEX idx_api_requests_ip_time ON public.api_requests (ip, occurred_at DESC);
CREATE INDEX idx_api_requests_token ON public.api_requests (token_id, occurred_at DESC);
GRANT SELECT ON public.api_requests TO authenticated;
GRANT ALL ON public.api_requests TO service_role;
ALTER TABLE public.api_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "api_requests_select" ON public.api_requests FOR SELECT TO authenticated USING (true);

-- -------------------------- alerts --------------------------
CREATE TABLE public.alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  severity public.severity_level NOT NULL DEFAULT 'medium',
  source_ip TEXT,
  endpoint TEXT,
  status public.alert_status NOT NULL DEFAULT 'open',
  detail TEXT NOT NULL DEFAULT '',
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  acknowledged_by UUID,
  resolved_by UUID,
  resolution_note TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_alerts_occurred_at ON public.alerts (occurred_at DESC);
GRANT SELECT, UPDATE ON public.alerts TO authenticated;
GRANT ALL ON public.alerts TO service_role;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "alerts_select" ON public.alerts FOR SELECT TO authenticated USING (true);
CREATE POLICY "alerts_update_staff" ON public.alerts FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_alerts_updated BEFORE UPDATE ON public.alerts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ------------------------- threats --------------------------
CREATE TABLE public.threats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip TEXT NOT NULL,
  endpoint TEXT,
  verdict public.verdict_type NOT NULL DEFAULT 'normal',
  confidence NUMERIC(5,4) NOT NULL DEFAULT 0,
  detector TEXT NOT NULL DEFAULT 'rule-based',
  is_ml BOOLEAN NOT NULL DEFAULT false,
  features JSONB NOT NULL DEFAULT '{}'::jsonb,
  reasons TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_threats_occurred_at ON public.threats (occurred_at DESC);
GRANT SELECT ON public.threats TO authenticated;
GRANT ALL ON public.threats TO service_role;
ALTER TABLE public.threats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "threats_select" ON public.threats FOR SELECT TO authenticated USING (true);

-- ------------------------ blocked_ips -----------------------
CREATE TABLE public.blocked_ips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ip TEXT NOT NULL,
  geo TEXT,
  reason TEXT NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0,
  blocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  permanent BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID,
  source TEXT NOT NULL DEFAULT 'manual',
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_blocked_ips_active_ip ON public.blocked_ips (ip) WHERE active;
GRANT SELECT, INSERT, UPDATE ON public.blocked_ips TO authenticated;
GRANT ALL ON public.blocked_ips TO service_role;
ALTER TABLE public.blocked_ips ENABLE ROW LEVEL SECURITY;
CREATE POLICY "blocked_ips_select" ON public.blocked_ips FOR SELECT TO authenticated USING (true);
CREATE POLICY "blocked_ips_insert_staff" ON public.blocked_ips FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "blocked_ips_update_staff" ON public.blocked_ips FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_blocked_ips_updated BEFORE UPDATE ON public.blocked_ips
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ------------------------ api_tokens ------------------------
CREATE TABLE public.api_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_id TEXT NOT NULL UNIQUE,
  subject TEXT,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  ips TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  state public.token_state NOT NULL DEFAULT 'active',
  uses INTEGER NOT NULL DEFAULT 0,
  failures INTEGER NOT NULL DEFAULT 0,
  last_seen_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.api_tokens TO authenticated;
GRANT ALL ON public.api_tokens TO service_role;
ALTER TABLE public.api_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "api_tokens_select" ON public.api_tokens FOR SELECT TO authenticated USING (true);
CREATE POLICY "api_tokens_update_staff" ON public.api_tokens FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_api_tokens_updated BEFORE UPDATE ON public.api_tokens
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ----------------------- security_logs ----------------------
CREATE TABLE public.security_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  channel TEXT NOT NULL DEFAULT 'security',
  severity public.severity_level NOT NULL DEFAULT 'low',
  actor TEXT,
  actor_id UUID,
  ip TEXT,
  message TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_security_logs_occurred_at ON public.security_logs (occurred_at DESC);
GRANT SELECT ON public.security_logs TO authenticated;
GRANT ALL ON public.security_logs TO service_role;
ALTER TABLE public.security_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "security_logs_select" ON public.security_logs FOR SELECT TO authenticated USING (true);

-- -------------------- rate_limit_policies -------------------
CREATE TABLE public.rate_limit_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope TEXT NOT NULL UNIQUE,
  per_minute INTEGER NOT NULL DEFAULT 120,
  per_hour INTEGER NOT NULL DEFAULT 3000,
  per_day INTEGER NOT NULL DEFAULT 50000,
  action TEXT NOT NULL DEFAULT 'block',
  block_minutes INTEGER NOT NULL DEFAULT 60,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rate_limit_policies TO authenticated;
GRANT ALL ON public.rate_limit_policies TO service_role;
ALTER TABLE public.rate_limit_policies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rl_select" ON public.rate_limit_policies FOR SELECT TO authenticated USING (true);
CREATE POLICY "rl_write_admin" ON public.rate_limit_policies FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_rl_updated BEFORE UPDATE ON public.rate_limit_policies
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- -------------------- detection_settings --------------------
CREATE TABLE public.detection_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  mode TEXT NOT NULL DEFAULT 'rule-based',
  algorithm TEXT NOT NULL DEFAULT 'Weighted z-score / rule ensemble (server-side)',
  external_service_url TEXT,
  contamination NUMERIC(4,3) NOT NULL DEFAULT 0.060,
  score_threshold NUMERIC(4,3) NOT NULL DEFAULT 0.650,
  window_minutes INTEGER NOT NULL DEFAULT 5,
  features TEXT[] NOT NULL DEFAULT ARRAY[
    'requests_per_minute','failed_requests','avg_response_time',
    'login_attempts','status_code_entropy','token_failures','distinct_ips_per_token'
  ]::TEXT[],
  last_evaluated_at TIMESTAMPTZ,
  last_trained_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.detection_settings TO authenticated;
GRANT ALL ON public.detection_settings TO service_role;
ALTER TABLE public.detection_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ds_select" ON public.detection_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "ds_update_admin" ON public.detection_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_ds_updated BEFORE UPDATE ON public.detection_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ------------------------ ingest_keys -----------------------
CREATE TABLE public.ingest_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL DEFAULT 'default',
  key TEXT NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID,
  last_used_at TIMESTAMPTZ,
  events_received BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.ingest_keys TO authenticated;
GRANT ALL ON public.ingest_keys TO service_role;
ALTER TABLE public.ingest_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ingest_keys_admin" ON public.ingest_keys FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_ingest_keys_updated BEFORE UPDATE ON public.ingest_keys
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ========================= seed data ========================
INSERT INTO public.detection_settings (id, notes)
VALUES ('default', 'Server-side statistical/rule ensemble. Set mode = ml and external_service_url to delegate scoring to a Python Isolation Forest service.');

INSERT INTO public.rate_limit_policies (scope, per_minute, per_hour, per_day, action, block_minutes) VALUES
  ('global', 600, 18000, 240000, 'throttle', 30),
  ('/api/login', 12, 120, 600, 'block', 1440),
  ('/api/payment', 30, 400, 2000, 'block', 60),
  ('/api/products', 240, 6000, 80000, 'throttle', 15);

INSERT INTO public.ingest_keys (label, key) VALUES ('demo-collector', 'sk_ingest_' || replace(gen_random_uuid()::text, '-', ''));

-- demo request events (flagged is_demo) across the last 24h
INSERT INTO public.api_requests (occurred_at, endpoint, method, status_code, response_time_ms, ip, geo, user_agent, subject, token_id, token_valid, verdict, anomaly_score, detector, request_body, headers, is_demo)
SELECT
  now() - (g * interval '7 minutes'),
  (ARRAY['/api/users','/api/login','/api/products','/api/payment','/api/orders','/api/token/refresh'])[1 + (g % 6)],
  (ARRAY['GET','POST','GET','POST','GET','POST'])[1 + (g % 6)],
  (ARRAY[200,200,201,401,429,500,403,204])[1 + (g % 8)],
  20 + (g * 13) % 900,
  (ARRAY['203.0.113.42','198.51.100.7','192.0.2.155','185.220.101.34','45.133.1.88','8.8.4.4'])[1 + (g % 6)],
  (ARRAY['Mumbai, IN','Frankfurt, DE','Ashburn, US','Singapore, SG','Amsterdam, NL','Lagos, NG'])[1 + (g % 6)],
  (ARRAY['Chrome/128 (macOS)','curl/8.6.0','python-requests/2.32','Firefox/129 (Windows)'])[1 + (g % 4)],
  (ARRAY['aarav@sentinel.dev','diya@sentinel.dev','rohan@sentinel.dev'])[1 + (g % 3)],
  'jwt_demo_' || (1000 + (g % 9)),
  (g % 11) <> 0,
  CASE WHEN (g % 8) IN (3,4) THEN 'suspicious'::public.verdict_type ELSE 'normal'::public.verdict_type END,
  CASE WHEN (g % 8) IN (3,4) THEN 0.7 + ((g % 25)::numeric / 100) ELSE ((g % 40)::numeric / 100) END,
  'rule-based',
  CASE WHEN (g % 2) = 0 THEN NULL ELSE '{"email":"***","payload":1}' END,
  jsonb_build_object('content-type','application/json','authorization','Bearer ***redacted***'),
  true
FROM generate_series(0, 199) AS g;

INSERT INTO public.api_tokens (token_id, subject, issued_at, expires_at, ips, state, uses, failures, last_seen_at, is_demo)
SELECT
  'jwt_demo_' || (1000 + g),
  (ARRAY['aarav@sentinel.dev','diya@sentinel.dev','rohan@sentinel.dev'])[1 + (g % 3)],
  now() - (g + 1) * interval '3 hours',
  now() + (CASE WHEN g % 4 = 1 THEN -2 ELSE 6 END) * interval '1 hour',
  CASE WHEN g % 3 = 0 THEN ARRAY['203.0.113.42','198.51.100.7','185.220.101.34'] ELSE ARRAY['203.0.113.42'] END,
  (CASE WHEN g % 7 = 0 THEN 'blacklisted' WHEN g % 4 = 1 THEN 'expired' WHEN g % 5 = 2 THEN 'revoked' ELSE 'active' END)::public.token_state,
  10 + g * 7,
  g % 5,
  now() - g * interval '11 minutes',
  true
FROM generate_series(0, 8) AS g;

INSERT INTO public.alerts (occurred_at, title, category, severity, source_ip, endpoint, status, detail, is_demo) VALUES
  (now() - interval '12 minutes', 'Rate limit exceeded — 812 req/min', 'rate-limit', 'critical', '185.220.101.34', '/api/login', 'open', 'Client burst exceeded the 12 req/min policy on /api/login. IP auto-blocked for 24h.', true),
  (now() - interval '48 minutes', 'Same token presented from 3 IP addresses', 'token-misuse', 'high', '198.51.100.7', '/api/orders', 'open', 'Token jwt_demo_1000 observed from 3 distinct IPs within the detection window.', true),
  (now() - interval '2 hours', 'Brute force pattern on /api/login', 'auth', 'high', '45.133.1.88', '/api/login', 'acknowledged', 'Repeated 401 responses from a single client with rotating user agents.', true),
  (now() - interval '5 hours', 'Anomaly score above threshold', 'anomaly', 'medium', '192.0.2.155', '/api/payment', 'resolved', 'Composite anomaly score 0.81 driven by requests/min and error ratio.', true);

INSERT INTO public.threats (occurred_at, ip, endpoint, verdict, confidence, detector, is_ml, features, reasons, is_demo) VALUES
  (now() - interval '15 minutes', '185.220.101.34', '/api/login', 'suspicious', 0.94, 'rule-ensemble-v1', false,
   '{"requests_per_minute":812,"failed_requests":43,"avg_response_time":96,"login_attempts":43,"token_failures":7,"distinct_ips_per_token":1}',
   ARRAY['requests/min far above policy','high 401 ratio'], true),
  (now() - interval '1 hour', '198.51.100.7', '/api/orders', 'suspicious', 0.78, 'rule-ensemble-v1', false,
   '{"requests_per_minute":140,"failed_requests":4,"avg_response_time":220,"login_attempts":0,"token_failures":2,"distinct_ips_per_token":3}',
   ARRAY['token reused across 3 IPs'], true),
  (now() - interval '3 hours', '8.8.4.4', '/api/products', 'normal', 0.21, 'rule-ensemble-v1', false,
   '{"requests_per_minute":22,"failed_requests":0,"avg_response_time":48,"login_attempts":0,"token_failures":0,"distinct_ips_per_token":1}',
   ARRAY[]::TEXT[], true);

INSERT INTO public.blocked_ips (ip, geo, reason, hits, blocked_at, expires_at, permanent, source, is_demo) VALUES
  ('185.220.101.34', 'Moscow, RU', 'Rate limit: 812 req/min on /api/login', 812, now() - interval '12 minutes', now() + interval '24 hours', false, 'auto', true),
  ('45.133.1.88', 'Amsterdam, NL', 'Brute force on /api/login', 143, now() - interval '2 hours', NULL, true, 'auto', true);

INSERT INTO public.security_logs (occurred_at, channel, severity, actor, ip, message, is_demo)
SELECT
  now() - (g * interval '17 minutes'),
  (ARRAY['security','audit','api','auth'])[1 + (g % 4)],
  (ARRAY['low','medium','high','critical'])[1 + (g % 4)]::public.severity_level,
  (ARRAY['system','aarav@sentinel.dev','diya@sentinel.dev'])[1 + (g % 3)],
  (ARRAY['203.0.113.42','198.51.100.7','185.220.101.34'])[1 + (g % 3)],
  (ARRAY[
    'IP auto-blocked by rate limiter (window 60s)',
    'Rate limit policy updated: 120 -> 90 req/min',
    'GET /api/products 200 in 42ms',
    'Login failed — invalid credentials'
  ])[1 + (g % 4)],
  true
FROM generate_series(0, 79) AS g;