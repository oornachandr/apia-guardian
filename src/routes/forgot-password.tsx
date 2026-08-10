import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { z } from "zod";
import { AuthShell } from "@/layouts/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Reset password — Sentinel" },
      { name: "description", content: "Request a password reset link for your Sentinel monitoring console account." },
      { property: "og:title", content: "Reset password — Sentinel" },
      { property: "og:description", content: "Request a Sentinel password reset link." },
    ],
  }),
  component: ForgotPassword,
});

const schema = z.string().trim().email().max(255);

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  return (
    <AuthShell
      title="Reset password"
      subtitle="We'll send a single-use reset link that expires in 15 minutes."
      footer={
        <Link to="/login" className="font-medium text-primary hover:underline">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="flex items-start gap-3 rounded-md border border-success/30 bg-success/10 p-3 text-xs">
          <MailCheck className="mt-0.5 size-4 shrink-0 text-success" />
          <p>
            If an account exists for <span className="num font-medium">{email}</span>, a reset link is on its way. Email
            delivery is a placeholder in this build.
          </p>
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = schema.safeParse(email);
            if (!parsed.success) {
              setError("Enter a valid email address");
              return;
            }
            setError("");
            setSent(true);
          }}
        >
          <div>
            <Label htmlFor="email" className="text-xs">
              Account email
            </Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5"
              maxLength={255}
              placeholder="you@company.com"
            />
            {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
          </div>
          <Button type="submit" className="w-full">
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
