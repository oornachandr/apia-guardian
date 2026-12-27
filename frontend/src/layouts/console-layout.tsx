import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BadgeCheck,
  BookOpen,
  BrainCircuit,
  ChartNoAxesCombined,
  FileText,
  FlaskConical,
  Gauge,
  LogOut,
  Menu,
  Moon,
  Shield,
  ShieldBan,
  Siren,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/badges";
import { useTheme } from "@/context/theme-context";
import { useAuth } from "@/context/auth-context";
import { useRealtime } from "@/context/realtime-context";
import { useMetrics } from "@/lib/queries";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/dashboard", label: "Overview", icon: Gauge },
  { to: "/requests", label: "API Requests", icon: Activity },
  { to: "/threats", label: "Threat Engine", icon: Shield },
  { to: "/alerts", label: "Alerts", icon: Siren },
  { to: "/blocked-ips", label: "Blocked IPs", icon: ShieldBan },
  { to: "/logs", label: "Logs", icon: FileText },
  { to: "/analytics", label: "Analytics", icon: ChartNoAxesCombined },
  { to: "/ml", label: "Detection Engine", icon: BrainCircuit },
  { to: "/test-lab", label: "Security Test Lab", icon: FlaskConical },
  { to: "/admin", label: "Admin Panel", icon: Users },
  { to: "/api-docs", label: "API Docs", icon: BookOpen },
] as const;

/** Pages hidden from the plain "user" role. */
const STAFF_ONLY: readonly string[] = ["/test-lab", "/admin", "/api-docs"];

export function ConsoleLayout({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggle } = useTheme();
  const { email, role, signOut } = useAuth();
  const { status, lastEventAt } = useRealtime();
  const { data: metrics } = useMetrics();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const openAlerts = metrics?.alerts_open ?? 0;

  const handleSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    void navigate({ to: "/login", replace: true });
  };

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-4">
      {NAV.filter(({ to }) => role === "admin" || role === "analyst" || !STAFF_ONLY.includes(to)).map(({ to, label, icon: Icon }) => {
        const active = pathname === to || pathname.startsWith(`${to}/`);
        return (
          <Link
            key={to}
            to={to}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
            )}
          >
            <Icon className={cn("size-4", active && "text-primary")} />
            <span className="flex-1">{label}</span>
            {to === "/alerts" && openAlerts > 0 ? <Pill tone="critical">{openAlerts}</Pill> : null}
            {active ? <span className="h-4 w-0.5 rounded-full bg-primary" /> : null}
          </Link>
        );
      })}
    </nav>
  );

  const brand = (
    <div className="flex items-center gap-2.5 px-4 py-4">
      <span className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">
        <Shield className="size-4" />
      </span>
      <div className="leading-tight">
        <p className="text-sm font-semibold">Sentinel</p>
        <p className="text-[11px] text-muted-foreground">API Threat Detection</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        {brand}
        {nav}
        <div className="border-t border-sidebar-border p-3">
          <div className="flex items-center gap-2 rounded-md bg-sidebar-accent/50 px-2.5 py-2">
            <BadgeCheck className="size-4 text-success" />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-xs font-medium">{email ?? "—"}</p>
              <p className="text-[11px] uppercase text-muted-foreground">{role ?? "loading…"}</p>
            </div>
          </div>
        </div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Close navigation"
            className="absolute inset-0 bg-foreground/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative flex h-full w-64 flex-col border-r border-sidebar-border bg-sidebar">
            <div className="flex items-center justify-between">
              {brand}
              <Button variant="ghost" size="icon" className="mr-2" onClick={() => setMobileOpen(false)}>
                <X className="size-4" />
              </Button>
            </div>
            {nav}
          </div>
        </div>
      ) : null}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)}>
            <Menu className="size-4" />
          </Button>
          <div className="flex items-center gap-2">
            <span className="relative grid size-2 place-items-center">
              {status === "live" ? (
                <>
                  <span className="absolute size-2 animate-ping rounded-full bg-success/70" />
                  <span className="size-2 rounded-full bg-success" />
                </>
              ) : (
                <span
                  className={cn("size-2 rounded-full", status === "connecting" ? "bg-warning" : "bg-critical")}
                />
              )}
            </span>
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {status === "live" ? "Live" : status === "connecting" ? "Connecting…" : "Offline"}
              {lastEventAt ? <> · last event {relativeTime(lastEventAt)}</> : null}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <Button variant="ghost" size="icon" aria-label="Toggle theme" onClick={toggle}>
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
            <Button variant="outline" size="sm" onClick={handleSignOut}>
              <LogOut className="size-3.5" />
              Sign out
            </Button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1500px] px-4 py-6">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
