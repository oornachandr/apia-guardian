import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export type Severity = "low" | "medium" | "high" | "critical";

const pill = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide num",
  {
    variants: {
      tone: {
        low: "border-info/30 bg-info/10 text-info",
        medium: "border-warning/35 bg-warning/15 text-warning",
        high: "border-primary/40 bg-primary/15 text-primary",
        critical: "border-critical/40 bg-critical/15 text-critical",
        success: "border-success/30 bg-success/10 text-success",
        neutral: "border-border bg-muted text-muted-foreground",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export type Tone = NonNullable<VariantProps<typeof pill>["tone"]>;

export function Pill({
  tone,
  className,
  children,
}: VariantProps<typeof pill> & { className?: string; children: React.ReactNode }) {
  return <span className={cn(pill({ tone }), className)}>{children}</span>;
}

export function SeverityBadge({ severity }: { severity: string }) {
  const tone = (["low", "medium", "high", "critical"] as const).includes(severity as Severity)
    ? (severity as Tone)
    : "neutral";
  return <Pill tone={tone}>{severity}</Pill>;
}

export function StatusBadge({ code }: { code: number }) {
  const tone: Tone =
    code < 300 ? "success" : code < 400 ? "neutral" : code === 429 ? "critical" : code < 500 ? "medium" : "critical";
  return <Pill tone={tone}>{code}</Pill>;
}

export function VerdictBadge({ verdict }: { verdict: "normal" | "suspicious" }) {
  return <Pill tone={verdict === "normal" ? "success" : "critical"}>{verdict}</Pill>;
}

export function StateBadge({ state }: { state: string }) {
  const map: Record<string, Tone> = {
    active: "success",
    open: "critical",
    acknowledged: "medium",
    resolved: "success",
    expired: "neutral",
    revoked: "medium",
    blacklisted: "critical",
    suspended: "critical",
  };
  return <Pill tone={map[state] ?? "neutral"}>{state}</Pill>;
}
