import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  delta,
  icon: Icon,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  delta?: number;
  icon: LucideIcon;
  hint?: string;
  tone?: "default" | "primary" | "critical";
}) {
  const Trend = (delta ?? 0) >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="panel relative overflow-hidden p-4">
      <div
        className={cn(
          "absolute inset-x-0 top-0 h-0.5",
          tone === "primary" && "bg-primary",
          tone === "critical" && "bg-critical",
          tone === "default" && "bg-border",
        )}
      />
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <Icon
          className={cn(
            "size-4",
            tone === "primary" ? "text-primary" : tone === "critical" ? "text-critical" : "text-muted-foreground",
          )}
        />
      </div>
      <p className="num mt-3 text-2xl font-semibold tracking-tight">{value}</p>
      <div className="mt-1 flex items-center gap-2 text-xs">
        {delta !== undefined ? (
          <span className={cn("num inline-flex items-center gap-0.5 font-medium", delta >= 0 ? "text-success" : "text-critical")}>
            <Trend className="size-3" />
            {Math.abs(delta)}%
          </span>
        ) : null}
        {hint ? <span className="text-muted-foreground">{hint}</span> : null}
      </div>
    </div>
  );
}
