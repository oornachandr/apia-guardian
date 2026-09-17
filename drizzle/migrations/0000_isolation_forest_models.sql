-- Persisted Isolation Forest models (serialized tree ensemble) + ML settings

CREATE TABLE public.ml_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version integer NOT NULL,
  algorithm text NOT NULL DEFAULT 'isolation-forest',
  n_estimators integer NOT NULL DEFAULT 120,
  sample_size integer NOT NULL DEFAULT 256,
  contamination numeric NOT NULL DEFAULT 0.06,
  features text[] NOT NULL DEFAULT ARRAY[]::text[],
  training_samples integer NOT NULL DEFAULT 0,
  score_cutoff numeric NOT NULL DEFAULT 0.6,
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  feature_importance jsonb NOT NULL DEFAULT '{}'::jsonb,
  model jsonb NOT NULL DEFAULT '{}'::jsonb,
  active boolean NOT NULL DEFAULT false,
  trained_by uuid,
  trained_at timestamp with time zone NOT NULL DEFAULT now(),
  training_ms integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX ml_models_active_idx ON public.ml_models (active, trained_at DESC);

GRANT SELECT ON public.ml_models TO authenticated;
GRANT ALL ON public.ml_models TO service_role;

ALTER TABLE public.ml_models ENABLE ROW LEVEL SECURITY;

CREATE POLICY ml_models_select ON public.ml_models
  FOR SELECT TO authenticated USING (true);

ALTER TABLE public.detection_settings
  ADD COLUMN IF NOT EXISTS ml_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS ml_weight numeric NOT NULL DEFAULT 0.45,
  ADD COLUMN IF NOT EXISTS n_estimators integer NOT NULL DEFAULT 120,
  ADD COLUMN IF NOT EXISTS sample_size integer NOT NULL DEFAULT 256,
  ADD COLUMN IF NOT EXISTS active_model_id uuid REFERENCES public.ml_models(id) ON DELETE SET NULL;

-- Lightweight view of the model catalogue for the ML dashboard
CREATE OR REPLACE FUNCTION public.ml_model_summary()
RETURNS TABLE(
  id uuid,
  version integer,
  algorithm text,
  n_estimators integer,
  sample_size integer,
  contamination numeric,
  training_samples integer,
  score_cutoff numeric,
  metrics jsonb,
  feature_importance jsonb,
  features text[],
  active boolean,
  training_ms integer,
  trained_at timestamp with time zone
)
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT m.id, m.version, m.algorithm, m.n_estimators, m.sample_size, m.contamination,
         m.training_samples, m.score_cutoff, m.metrics, m.feature_importance, m.features,
         m.active, m.training_ms, m.trained_at
  FROM public.ml_models m
  ORDER BY m.trained_at DESC
  LIMIT 20;
$$;

-- ML scoring coverage for the dashboard
CREATE OR REPLACE FUNCTION public.ml_scoring_stats()
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT jsonb_build_object(
    'scored_total', (SELECT count(*) FROM public.threats WHERE is_ml),
    'scored_24h', (SELECT count(*) FROM public.threats WHERE is_ml AND occurred_at > now() - interval '24 hours'),
    'ml_suspicious_24h', (SELECT count(*) FROM public.threats WHERE is_ml AND verdict = 'suspicious' AND occurred_at > now() - interval '24 hours'),
    'avg_confidence_24h', (SELECT COALESCE(round(avg(confidence)::numeric, 3), 0) FROM public.threats WHERE is_ml AND occurred_at > now() - interval '24 hours'),
    'agreement_rate', (
      SELECT COALESCE(round(100.0 * count(*) FILTER (WHERE (features->>'ml_score')::numeric >= 0.5) / NULLIF(count(*), 0), 1), 0)
      FROM public.threats
      WHERE is_ml AND verdict = 'suspicious' AND features ? 'ml_score'
    )
  );
$$;