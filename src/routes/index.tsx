import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Activity, BrainCircuit, Radio, Shield, ShieldBan } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/badges";
import { useAuth } from "@/context/auth-context";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sentinel — Secure API Monitoring & Threat Detection" },
      {
        name: "description",
        content:
          "Sentinel monitors REST API traffic in real time: rate-limit abuse, token misuse, injection patterns and anomaly scoring, all persisted in Postgres.",
      },
      { property: "og:title", content: "Sentinel — Secure API Monitoring & Threat Detection" },
      {
        property: "og:description",
        content: "Real-time API monitoring console with server-side threat detection and live Postgres event streaming.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: Activity, title: "Real ingestion", body: "External clients POST telemetry to /api/public/ingest with an ingest key." },
  { icon: BrainCircuit, title: "Server-side detection", body: "Weighted rule + entropy ensemble scores every event and stores the explanation." },
  { icon: ShieldBan, title: "Automatic blocking", body: "Rate-limit policies create persistent IP blocks with expiry and admin unblock." },
  { icon: Radio, title: "Live dashboards", body: "Postgres change streams push requests, threats, alerts and blocks instantly." },
];

function Landing() {
  const { session, ready } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (ready && session) void navigate({ to: "/dashboard", replace: true });
  }, [ready, session, navigate]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="grid-backdrop pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center px-4 py-16 text-center">
        <span className="grid size-11 place-items-center rounded-lg bg-primary text-primary-foreground">
          <Shield className="size-5" />
        </span>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight sm:text-4xl">
          Secure API Monitoring &amp; Threat Detection
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Sentinel ingests live API request telemetry, scores it server-side for rate abuse, credential stuffing, token
          misuse, injection patterns and traffic anomalies, then streams the verdict to every open dashboard.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link to="/login">Sign in to the console</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/register">Create an account</Link>
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Pill tone="neutral">Postgres + RLS</Pill>
          <Pill tone="neutral">Realtime change streams</Pill>
          <Pill tone="neutral">Role-based access</Pill>
        </div>

        <div className="mt-12 grid w-full gap-3 text-left sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="panel p-4">
              <Icon className="size-4 text-primary" />
              <h2 className="mt-2 text-sm font-semibold">{title}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
