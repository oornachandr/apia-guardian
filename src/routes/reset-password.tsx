import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { AuthShell } from "@/layouts/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/auth-context";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — Sentinel API Monitoring" },
      { name: "description", content: "Choose a new password for your Sentinel API monitoring console account." },
      { property: "og:title", content: "Set a new password — Sentinel API Monitoring" },
      { property: "og:description", content: "Complete your Sentinel password recovery." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPassword,
});

const schema = z
  .object({
    password: z
      .string()
      .min(8, { message: "Use at least 8 characters" })
      .max(128)
      .regex(/[A-Z]/, { message: "Include an uppercase letter" })
      .regex(/[0-9]/, { message: "Include a number" }),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match", path: ["confirm"] });

function ResetPassword() {
  const { updatePassword, session, ready } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0])] = issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await updatePassword(parsed.data.password);
      toast.success("Password updated");
      void navigate({ to: "/dashboard", replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update password");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Open this page from the recovery email so the session is authenticated."
      footer={
        <Link to="/login" className="font-medium text-primary hover:underline">
          Back to sign in
        </Link>
      }
    >
      {ready && !session ? (
        <div className="rounded-md border border-warning/35 bg-warning/10 p-3 text-xs text-warning">
          No recovery session detected. Request a fresh link from{" "}
          <Link to="/forgot-password" className="font-medium underline">
            forgot password
          </Link>
          .
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3.5" noValidate>
          <div>
            <Label htmlFor="password" className="text-xs">
              New password
            </Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className="mt-1.5"
            />
            {errors["password"] ? <p className="mt-1 text-xs text-destructive">{errors["password"]}</p> : null}
          </div>
          <div>
            <Label htmlFor="confirm" className="text-xs">
              Confirm password
            </Label>
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={form.confirm}
              onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))}
              className="mt-1.5"
            />
            {errors["confirm"] ? <p className="mt-1 text-xs text-destructive">{errors["confirm"]}</p> : null}
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            Update password
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
