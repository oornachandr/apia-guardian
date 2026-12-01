import { Link } from "@tanstack/react-router";
import { Shield } from "lucide-react";
import type { ReactNode } from "react";
import { Pill } from "@/components/badges";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10">
      <div className="grid-backdrop pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative w-full max-w-sm">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground">
            <Shield className="size-4" />
          </span>
          <span className="text-base font-semibold tracking-tight">Sentinel</span>
        </Link>
        <div className="panel p-6">
          <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
          <div className="mt-5">{children}</div>
        </div>
        <div className="mt-4 text-center text-xs text-muted-foreground">{footer}</div>
        <div className="mt-4 flex justify-center gap-2">
          <Pill tone="neutral">JWT + refresh</Pill>
          <Pill tone="neutral">bcrypt</Pill>
          <Pill tone="neutral">RBAC</Pill>
        </div>
      </div>
    </div>
  );
}
