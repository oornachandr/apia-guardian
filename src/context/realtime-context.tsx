import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/auth-context";
import { queryKeys } from "@/lib/queries";

export type LiveEventKind = "request" | "threat" | "alert" | "block" | "log";

export interface LiveEvent {
  id: string;
  kind: LiveEventKind;
  at: string;
  title: string;
  detail: string;
  severity: "low" | "medium" | "high" | "critical" | "info";
}

interface RealtimeValue {
  status: "connecting" | "live" | "offline";
  lastEventAt: string | null;
  events: LiveEvent[];
  paused: boolean;
  setPaused: (v: boolean) => void;
  clear: () => void;
  eventCount: number;
}

const RealtimeContext = createContext<RealtimeValue | null>(null);

const TABLE_KEYS: Record<string, readonly (readonly string[])[]> = {
  api_requests: [
    queryKeys.metrics,
    queryKeys.requests,
    queryKeys.requestRate,
    queryKeys.traffic,
    queryKeys.statusDistribution,
    queryKeys.topEndpoints,
    queryKeys.topClients,
    queryKeys.tokens,
  ],
  threats: [queryKeys.metrics, queryKeys.threats],
  alerts: [queryKeys.metrics, queryKeys.alerts, queryKeys.threatCategories],
  blocked_ips: [queryKeys.metrics, queryKeys.blocked],
  security_logs: [queryKeys.logs],
  audit_logs: [queryKeys.audit],
};

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<RealtimeValue["status"]>("connecting");
  const [lastEventAt, setLastEventAt] = useState<string | null>(null);
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [eventCount, setEventCount] = useState(0);
  const pausedRef = useRef(false);
  const [paused, setPausedState] = useState(false);
  const seen = useRef<Set<string>>(new Set());
  const invalidateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingKeys = useRef<Set<string>>(new Set());

  const setPaused = useCallback((v: boolean) => {
    pausedRef.current = v;
    setPausedState(v);
  }, []);

  const clear = useCallback(() => setEvents([]), []);

  const scheduleInvalidate = useCallback(
    (table: string) => {
      for (const key of TABLE_KEYS[table] ?? []) pendingKeys.current.add(JSON.stringify(key));
      if (invalidateTimer.current) return;
      invalidateTimer.current = setTimeout(() => {
        invalidateTimer.current = null;
        const keys = [...pendingKeys.current];
        pendingKeys.current.clear();
        for (const raw of keys) {
          void queryClient.invalidateQueries({ queryKey: JSON.parse(raw) as unknown[] });
        }
      }, 400);
    },
    [queryClient],
  );

  const push = useCallback((event: LiveEvent) => {
    if (seen.current.has(event.id)) return;
    seen.current.add(event.id);
    if (seen.current.size > 2000) seen.current = new Set([...seen.current].slice(-500));
    setLastEventAt(new Date().toISOString());
    setEventCount((c) => c + 1);
    if (pausedRef.current) return;
    setEvents((prev) => [event, ...prev].slice(0, 120));
  }, []);

  useEffect(() => {
    if (!session) {
      setStatus("offline");
      return;
    }
    setStatus("connecting");

    const channel = supabase
      .channel("sentinel-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "api_requests" }, (payload) => {
        scheduleInvalidate("api_requests");
        const row = payload.new as Record<string, unknown>;
        if (!row?.["id"]) return;
        push({
          id: `req-${String(row["id"])}`,
          kind: "request",
          at: String(row["occurred_at"] ?? new Date().toISOString()),
          title: `${String(row["method"])} ${String(row["endpoint"])}`,
          detail: `${String(row["status_code"])} · ${String(row["response_time_ms"])}ms · ${String(row["ip"])} · score ${String(row["anomaly_score"])}`,
          severity: row["verdict"] === "suspicious" ? "high" : "info",
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "threats" }, (payload) => {
        scheduleInvalidate("threats");
        const row = payload.new as Record<string, unknown>;
        if (!row?.["id"] || row["verdict"] !== "suspicious") return;
        push({
          id: `threat-${String(row["id"])}`,
          kind: "threat",
          at: String(row["occurred_at"] ?? new Date().toISOString()),
          title: `Threat scored ${String(row["confidence"])} on ${String(row["endpoint"] ?? "unknown endpoint")}`,
          detail: `${String(row["detector"])} · ${(row["reasons"] as string[] | null)?.join(" · ") ?? ""}`,
          severity: Number(row["confidence"]) >= 0.85 ? "critical" : "high",
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "alerts" }, (payload) => {
        scheduleInvalidate("alerts");
        const row = payload.new as Record<string, unknown>;
        if (!row?.["id"]) return;
        const severity = String(row["severity"] ?? "medium") as LiveEvent["severity"];
        push({
          id: `alert-${String(row["id"])}-${String(row["status"])}-${String(row["updated_at"] ?? "")}`,
          kind: "alert",
          at: String(row["occurred_at"] ?? new Date().toISOString()),
          title: String(row["title"]),
          detail: `${String(row["category"])} · ${String(row["status"])} · ${String(row["source_ip"] ?? "—")}`,
          severity,
        });
        if (payload.eventType === "INSERT" && (severity === "critical" || severity === "high")) {
          toast.error(`${severity.toUpperCase()} · ${String(row["title"])}`, {
            description: String(row["detail"] ?? ""),
          });
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "blocked_ips" }, (payload) => {
        scheduleInvalidate("blocked_ips");
        const row = payload.new as Record<string, unknown>;
        if (!row?.["id"]) return;
        push({
          id: `block-${String(row["id"])}-${String(row["updated_at"] ?? "")}-${String(row["active"])}`,
          kind: "block",
          at: String(row["blocked_at"] ?? new Date().toISOString()),
          title: row["active"] ? `IP blocked: ${String(row["ip"])}` : `IP unblocked: ${String(row["ip"])}`,
          detail: `${String(row["reason"])} · ${String(row["source"])}`,
          severity: row["active"] ? "high" : "info",
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "security_logs" }, (payload) => {
        scheduleInvalidate("security_logs");
        const row = payload.new as Record<string, unknown>;
        if (!row?.["id"]) return;
        push({
          id: `log-${String(row["id"])}`,
          kind: "log",
          at: String(row["occurred_at"] ?? new Date().toISOString()),
          title: String(row["message"]),
          detail: `${String(row["channel"])} · ${String(row["actor"] ?? "system")} · ${String(row["ip"] ?? "—")}`,
          severity: String(row["severity"] ?? "low") as LiveEvent["severity"],
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "audit_logs" }, () =>
        scheduleInvalidate("audit_logs"),
      )
      .subscribe((state) => {
        if (state === "SUBSCRIBED") setStatus("live");
        else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT" || state === "CLOSED") setStatus("offline");
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [session, push, scheduleInvalidate]);

  const value = useMemo<RealtimeValue>(
    () => ({ status, lastEventAt, events, paused, setPaused, clear, eventCount }),
    [status, lastEventAt, events, paused, setPaused, clear, eventCount],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error("useRealtime must be used inside RealtimeProvider");
  return ctx;
}
