import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, MailCheck } from "lucide-react";
import { AuthShell } from "@/layouts/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/auth-context";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create account — Sentinel API Monitoring" },
      { name: "description", content: "Register an operator account for the Sentinel API monitoring and threat detection console." },
      { property: "og:title", content: "Create account — Sentinel API Monitoring" },
      { property: "og:description", content: "Register for the API threat detection console." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RegisterPage,
});

const schema = z
  .object({
    name: z.string().trim().min(2, { message: "Name is too short" }).max(80),
    email: z.string().trim().email({ message: "Enter a valid email address" }).max(255),
    password: z
      .string()
      .min(8, { message: "Use at least 8 characters" })
      .max(128)
      .regex(/[A-Z]/, { message: "Include an uppercase letter" })
      .regex(/[0-9]/, { message: "Include a number" }),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match", path: ["confirm"] });

function RegisterPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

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
      const { needsConfirmation } = await signUp(parsed.data.email, parsed.data.password, parsed.data.name);
      if (needsConfirmation) {
        setSent(true);
        toast.success("Account created — confirm your email to sign in");
      } else {
        toast.success("Account created");
        void navigate({ to: "/dashboard", replace: true });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  };

  const field = (key: keyof typeof form, label: string, type = "text", autoComplete?: string) => (
    <div>
      <Label htmlFor={key} className="text-xs">
        {label}
      </Label>
      <Input
        id={key}
        type={type}
        autoComplete={autoComplete}
        value={form[key]}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
        className="mt-1.5"
        maxLength={255}
      />
      {errors[key] ? <p className="mt-1 text-xs text-destructive">{errors[key]}</p> : null}
    </div>
  );

  return (
    <AuthShell
      title={sent ? "Confirm your email" : "Create account"}
      subtitle={
        sent
          ? "We sent a confirmation link. Open it, then sign in to reach the console."
          : "The first account created becomes administrator. Later accounts start as analyst."
      }
      footer={
        <>
          Already registered?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-md border border-success/30 bg-success/10 p-3 text-xs text-success">
            <MailCheck className="mt-0.5 size-4 shrink-0" />
            <p>Confirmation email sent to {form.email}. The link returns you here.</p>
          </div>
          <Button variant="outline" className="w-full" onClick={() => navigate({ to: "/login" })}>
            Go to sign in
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3.5" noValidate>
          {field("name", "Full name", "text", "name")}
          {field("email", "Email", "email", "email")}
          {field("password", "Password", "password", "new-password")}
          {field("confirm", "Confirm password", "password", "new-password")}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            Create account
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
