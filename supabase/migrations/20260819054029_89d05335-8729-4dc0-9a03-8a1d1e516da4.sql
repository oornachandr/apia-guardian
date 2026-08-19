-- 1. audit_logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid,
  actor_email text,
  action text NOT NULL,
  target text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS audit_logs_select_staff ON public.audit_logs;
CREATE POLICY audit_logs_select_staff ON public.audit_logs
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

-- 2. realtime
ALTER TABLE public.api_requests REPLICA IDENTITY FULL;
ALTER TABLE public.threats REPLICA IDENTITY FULL;
ALTER TABLE public.alerts REPLICA IDENTITY FULL;
ALTER TABLE public.blocked_ips REPLICA IDENTITY FULL;
ALTER TABLE public.security_logs REPLICA IDENTITY FULL;
ALTER TABLE public.audit_logs REPLICA IDENTITY FULL;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['api_requests','threats','alerts','blocked_ips','security_logs','audit_logs']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;

-- 3. new user bootstrap
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE assigned public.app_role;
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, COALESCE(NEW.email, ''), NEW.raw_user_meta_data->>'full_name')
  ON CONFLICT (id) DO NOTHING;

  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    assigned := 'analyst';
  ELSE
    assigned := 'admin';
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, assigned)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 4. live aggregates
CREATE OR REPLACE FUNCTION public.dashboard_metrics()
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'total_requests', (SELECT count(*) FROM public.api_requests),
    'requests_24h', (SELECT count(*) FROM public.api_requests WHERE occurred_at > now() - interval '24 hours'),
    'requests_last_minute', (SELECT count(*) FROM public.api_requests WHERE occurred_at > now() - interval '1 minute'),
    'monitored_endpoints', (SELECT count(DISTINCT endpoint) FROM public.api_requests),
    'active_subjects', (SELECT count(DISTINCT subject) FROM public.api_requests WHERE occurred_at > now() - interval '24 hours' AND subject IS NOT NULL),
    'threats_total', (SELECT count(*) FROM public.threats WHERE verdict = 'suspicious'),
    'threats_24h', (SELECT count(*) FROM public.threats WHERE verdict = 'suspicious' AND occurred_at > now() - interval '24 hours'),
    'alerts_open', (SELECT count(*) FROM public.alerts WHERE status = 'open'),
    'alerts_total', (SELECT count(*) FROM public.alerts),
    'blocked_active', (SELECT count(*) FROM public.blocked_ips WHERE active AND (permanent OR expires_at IS NULL OR expires_at > now())),
    'error_rate', (SELECT COALESCE(round(100.0 * count(*) FILTER (WHERE status_code >= 400) / NULLIF(count(*),0), 2), 0) FROM public.api_requests WHERE occurred_at > now() - interval '24 hours'),
    'avg_response_ms', (SELECT COALESCE(round(avg(response_time_ms)), 0) FROM public.api_requests WHERE occurred_at > now() - interval '24 hours')
  );
$$;
GRANT EXECUTE ON FUNCTION public.dashboard_metrics() TO authenticated;

CREATE OR REPLACE FUNCTION public.request_rate(_minutes integer DEFAULT 15)
RETURNS TABLE(bucket timestamptz, requests bigint, errors bigint, suspicious bigint)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT g.bucket,
    COALESCE(count(r.id), 0) AS requests,
    COALESCE(count(r.id) FILTER (WHERE r.status_code >= 400), 0) AS errors,
    COALESCE(count(r.id) FILTER (WHERE r.verdict = 'suspicious'), 0) AS suspicious
  FROM generate_series(
    date_trunc('minute', now()) - make_interval(mins => GREATEST(_minutes,1) - 1),
    date_trunc('minute', now()),
    interval '1 minute'
  ) AS g(bucket)
  LEFT JOIN public.api_requests r
    ON date_trunc('minute', r.occurred_at) = g.bucket
  GROUP BY g.bucket
  ORDER BY g.bucket;
$$;
GRANT EXECUTE ON FUNCTION public.request_rate(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.traffic_by_hour(_hours integer DEFAULT 24)
RETURNS TABLE(bucket timestamptz, requests bigint, blocked bigint, errors bigint)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT g.bucket,
    COALESCE(count(r.id), 0) AS requests,
    COALESCE(count(r.id) FILTER (WHERE r.status_code = 429 OR r.verdict = 'suspicious'), 0) AS blocked,
    COALESCE(count(r.id) FILTER (WHERE r.status_code >= 400), 0) AS errors
  FROM generate_series(
    date_trunc('hour', now()) - make_interval(hours => GREATEST(_hours,1) - 1),
    date_trunc('hour', now()),
    interval '1 hour'
  ) AS g(bucket)
  LEFT JOIN public.api_requests r
    ON date_trunc('hour', r.occurred_at) = g.bucket
  GROUP BY g.bucket
  ORDER BY g.bucket;
$$;
GRANT EXECUTE ON FUNCTION public.traffic_by_hour(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.top_endpoints(_limit integer DEFAULT 8)
RETURNS TABLE(endpoint text, requests bigint, errors bigint, p95_ms numeric, suspicious bigint)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT r.endpoint,
    count(*) AS requests,
    count(*) FILTER (WHERE r.status_code >= 400) AS errors,
    round(COALESCE(percentile_disc(0.95) WITHIN GROUP (ORDER BY r.response_time_ms), 0)) AS p95_ms,
    count(*) FILTER (WHERE r.verdict = 'suspicious') AS suspicious
  FROM public.api_requests r
  GROUP BY r.endpoint
  ORDER BY count(*) DESC
  LIMIT GREATEST(_limit, 1);
$$;
GRANT EXECUTE ON FUNCTION public.top_endpoints(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.top_clients(_limit integer DEFAULT 6)
RETURNS TABLE(ip text, geo text, requests bigint, suspicious bigint, max_score numeric)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT r.ip, max(r.geo) AS geo,
    count(*) AS requests,
    count(*) FILTER (WHERE r.verdict = 'suspicious') AS suspicious,
    COALESCE(max(r.anomaly_score), 0) AS max_score
  FROM public.api_requests r
  GROUP BY r.ip
  ORDER BY count(*) DESC
  LIMIT GREATEST(_limit, 1);
$$;
GRANT EXECUTE ON FUNCTION public.top_clients(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.status_distribution()
RETURNS TABLE(code text, count bigint)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT (r.status_code::text) AS code, count(*) AS count
  FROM public.api_requests r
  GROUP BY r.status_code
  ORDER BY r.status_code;
$$;
GRANT EXECUTE ON FUNCTION public.status_distribution() TO authenticated;

CREATE OR REPLACE FUNCTION public.threat_categories()
RETURNS TABLE(name text, value bigint)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT a.category AS name, count(*) AS value
  FROM public.alerts a
  GROUP BY a.category
  ORDER BY count(*) DESC;
$$;
GRANT EXECUTE ON FUNCTION public.threat_categories() TO authenticated;

-- 5. defaults
INSERT INTO public.detection_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.rate_limit_policies (scope, per_minute, per_hour, per_day, action, block_minutes)
SELECT * FROM (VALUES
  ('global', 240, 6000, 80000, 'block', 30),
  ('ip', 90, 2000, 20000, 'block', 60),
  ('token', 120, 3000, 30000, 'block', 45)
) AS v(scope, per_minute, per_hour, per_day, action, block_minutes)
WHERE NOT EXISTS (SELECT 1 FROM public.rate_limit_policies p WHERE p.scope = v.scope);