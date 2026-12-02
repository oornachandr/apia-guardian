import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Charts are measured in the browser; render them after hydration only. */
export function ChartFrame({
  title,
  subtitle,
  action,
  height = 260,
  className,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  height?: number;
  className?: string;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <section className={cn("panel flex flex-col p-4", className)}>
      <header className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p> : null}
        </div>
        {action}
      </header>
      <div style={{ height }} className="w-full">
        {mounted ? children : <div className="h-full w-full animate-pulse rounded-md bg-muted" />}
      </div>
    </section>
  );
}
