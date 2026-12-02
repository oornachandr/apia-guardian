/**
 * All dashboard reads. Every hook queries the Postgres database through the
 * browser Supabase client (RLS-scoped to the signed-in user) or a SQL
 * aggregate function. There is no mock data anywhere in this path.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type ApiRequestRow = Database["public"]["Tables"]["api_requests"]["Row"];
export type AlertRow = Database["public"]["Tables"]["alerts"]["Row"];
export type ThreatRow = Database["public"]["Tables"]["threats"]["Row"];
export type BlockedIpRow = Database["public"]["Tables"]["blocked_ips"]["Row"];
export type SecurityLogRow = Database["public"]["Tables"]["security_logs"]["Row"];
export type TokenRow = Database["public"]["Tables"]["api_tokens"]["Row"];
export type PolicyRow = Database["public"]["Tables"]["rate_limit_policies"]["Row"];
export type SettingsRow = Database["public"]["Tables"]["detection_settings"]["Row"];
export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type AuditRow = Database["public"]["Tables"]["audit_logs"]["Row"];

export interface DashboardMetrics {
  total_requests: number;
  requests_24h: number;
  requests_last_minute: number;
  monitored_endpoints: number;
  active_subjects: number;
  threats_total: number;
  threats_24h: number;
  alerts_open: number;
  alerts_total: number;
  blocked_active: number;
  error_rate: number;
  avg_response_ms: number;
}

function unwrap<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return (data ?? ([] as unknown as T)) as T;
}

export const queryKeys = {
  metrics: ["metrics"] as const,
  requests: ["requests"] as const,
  alerts: ["alerts"] as const,
  threats: ["threats"] as const,
  blocked: ["blocked-ips"] as const,
  logs: ["security-logs"] as const,
  tokens: ["tokens"] as const,
  policies: ["policies"] as const,
  settings: ["detection-settings"] as const,
  profiles: ["profiles"] as const,
  roles: ["user-roles"] as const,
  audit: ["audit-logs"] as const,
  requestRate: ["request-rate"] as const,
  traffic: ["traffic-by-hour"] as const,
  statusDistribution: ["status-distribution"] as const,
  threatCategories: ["threat-categories"] as const,
  topEndpoints: ["top-endpoints"] as const,
  topClients: ["top-clients"] as const,
};

export function useMetrics() {
  return useQuery({
    queryKey: queryKeys.metrics,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("dashboard_metrics");
      if (error) throw new Error(error.message);
      return data as unknown as DashboardMetrics;
    },
  });
}

export function useRequests(limit = 200) {
  return useQuery({
    queryKey: [...queryKeys.requests, limit],
    queryFn: async () =>
      unwrap<ApiRequestRow[]>(
        await supabase.from("api_requests").select("*").order("occurred_at", { ascending: false }).limit(limit),
      ),
  });
}

export function useAlerts(limit = 200) {
  return useQuery({
    queryKey: [...queryKeys.alerts, limit],
    queryFn: async () =>
      unwrap<AlertRow[]>(
        await supabase.from("alerts").select("*").order("occurred_at", { ascending: false }).limit(limit),
      ),
  });
}

export function useThreats(limit = 200) {
  return useQuery({
    queryKey: [...queryKeys.threats, limit],
    queryFn: async () =>
      unwrap<ThreatRow[]>(
        await supabase.from("threats").select("*").order("occurred_at", { ascending: false }).limit(limit),
      ),
  });
}

export function useBlockedIps() {
  return useQuery({
    queryKey: queryKeys.blocked,
    queryFn: async () =>
      unwrap<BlockedIpRow[]>(
        await supabase.from("blocked_ips").select("*").order("blocked_at", { ascending: false }).limit(300),
      ),
  });
}

export function useSecurityLogs(limit = 500) {
  return useQuery({
    queryKey: [...queryKeys.logs, limit],
    queryFn: async () =>
      unwrap<SecurityLogRow[]>(
        await supabase.from("security_logs").select("*").order("occurred_at", { ascending: false }).limit(limit),
      ),
  });
}

export function useTokens() {
  return useQuery({
    queryKey: queryKeys.tokens,
    queryFn: async () =>
      unwrap<TokenRow[]>(
        await supabase.from("api_tokens").select("*").order("last_seen_at", { ascending: false, nullsFirst: false }).limit(200),
      ),
  });
}

export function usePolicies() {
  return useQuery({
    queryKey: queryKeys.policies,
    queryFn: async () => unwrap<PolicyRow[]>(await supabase.from("rate_limit_policies").select("*").order("scope")),
  });
}

export function useDetectionSettings() {
  return useQuery({
    queryKey: queryKeys.settings,
    queryFn: async () => {
      const { data, error } = await supabase.from("detection_settings").select("*").eq("id", "default").maybeSingle();
      if (error) throw new Error(error.message);
      return data as SettingsRow | null;
    },
  });
}

export function useProfiles() {
  return useQuery({
    queryKey: queryKeys.profiles,
    queryFn: async () => {
      const [profiles, roles] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("user_id,role"),
      ]);
      if (profiles.error) throw new Error(profiles.error.message);
      if (roles.error) throw new Error(roles.error.message);
      const roleMap = new Map<string, string>();
      for (const r of roles.data ?? []) roleMap.set(r.user_id, r.role);
      return (profiles.data ?? []).map((p) => ({ ...p, role: roleMap.get(p.id) ?? "user" }));
    },
  });
}

export function useAuditLogs(limit = 200) {
  return useQuery({
    queryKey: [...queryKeys.audit, limit],
    queryFn: async () =>
      unwrap<AuditRow[]>(
        await supabase.from("audit_logs").select("*").order("occurred_at", { ascending: false }).limit(limit),
      ),
  });
}

/* ---------- SQL aggregates (computed in Postgres, never in the browser) ---------- */

export function useRequestRate(minutes = 15) {
  return useQuery({
    queryKey: [...queryKeys.requestRate, minutes],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("request_rate", { _minutes: minutes });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

export function useTrafficByHour(hours = 24) {
  return useQuery({
    queryKey: [...queryKeys.traffic, hours],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("traffic_by_hour", { _hours: hours });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

export function useStatusDistribution() {
  return useQuery({
    queryKey: queryKeys.statusDistribution,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("status_distribution");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

export function useThreatCategories() {
  return useQuery({
    queryKey: queryKeys.threatCategories,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("threat_categories");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

export function useTopEndpoints(limit = 8) {
  return useQuery({
    queryKey: [...queryKeys.topEndpoints, limit],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("top_endpoints", { _limit: limit });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

export function useTopClients(limit = 6) {
  return useQuery({
    queryKey: [...queryKeys.topClients, limit],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("top_clients", { _limit: limit });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}
