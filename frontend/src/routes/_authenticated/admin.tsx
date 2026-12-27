import { requireStaff } from "@/lib/require-staff";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { KeyRound, ShieldCheck, SlidersHorizontal, UserCog } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/layouts/console-layout";
import { Pill, StateBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  compact,
  formatTime,
  rateLimitPolicies as seedPolicies,
  relativeTime,
  tokens,
  users as seedUsers,
  type Role,
  type UserAccount,
} from "@/lib/mock-data";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: requireStaff,
  head: () => ({
    meta: [
      { title: "Admin Panel — Sentinel" },
      {
        name: "description",
        content: "Manage users, roles, JWT tokens, rate-limit policies and platform security controls for the monitoring system.",
      },
      { property: "og:title", content: "Admin Panel — Sentinel" },
      { property: "og:description", content: "Role-based administration for users, tokens and rate-limit policies." },
    ],
  }),
  component: Admin,
});

function Admin() {
  const [users, setUsers] = useState<UserAccount[]>(seedUsers);
  const [policies, setPolicies] = useState(seedPolicies);

  const updateRole = (id: string, role: Role) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role } : u)));
    toast.success(`Role updated to ${role}`);
  };

  return (
    <>
      <PageHeader
        title="Admin panel"
        description="Role-based administration surface. Only accounts with the admin role can change policies, revoke tokens or edit denylists."
        actions={<Pill tone="high">admin scope</Pill>}
      />

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">
            <UserCog className="size-3.5" /> Users & roles
          </TabsTrigger>
          <TabsTrigger value="tokens">
            <KeyRound className="size-3.5" /> Tokens
          </TabsTrigger>
          <TabsTrigger value="limits">
            <SlidersHorizontal className="size-3.5" /> Rate limits
          </TabsTrigger>
          <TabsTrigger value="security">
            <ShieldCheck className="size-3.5" /> Security controls
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-3">
          <section className="panel overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>MFA</TableHead>
                  <TableHead>Requests</TableHead>
                  <TableHead>Last seen</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="text-xs font-medium">{u.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{u.email}</TableCell>
                    <TableCell>
                      <Select value={u.role} onValueChange={(v) => updateRole(u.id, v as Role)}>
                        <SelectTrigger className="h-8 w-[120px] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="admin">admin</SelectItem>
                          <SelectItem value="analyst">analyst</SelectItem>
                          <SelectItem value="user">user</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>{u.mfa ? <Pill tone="success">on</Pill> : <Pill tone="medium">off</Pill>}</TableCell>
                    <TableCell className="num text-xs">{compact(u.requests)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{relativeTime(u.lastSeen)}</TableCell>
                    <TableCell className="text-right">
                      <StateBadge state={u.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        </TabsContent>

        <TabsContent value="tokens" className="mt-3">
          <section className="panel overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Token ID</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Issued</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead>Distinct IPs</TableHead>
                  <TableHead>Uses</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tokens.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="num text-xs">{t.id}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{t.subject}</TableCell>
                    <TableCell className="num text-xs text-muted-foreground">{relativeTime(t.issuedAt)}</TableCell>
                    <TableCell className="num text-xs text-muted-foreground">{formatTime(t.expiresAt)}</TableCell>
                    <TableCell>
                      <Pill tone={t.ips.length > 2 ? "critical" : "neutral"}>{t.ips.length}</Pill>
                    </TableCell>
                    <TableCell className="num text-xs">{t.uses}</TableCell>
                    <TableCell>
                      <StateBadge state={t.state} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => toast.success(`${t.id} added to blacklist`)}>
                        Revoke
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        </TabsContent>

        <TabsContent value="limits" className="mt-3">
          <section className="panel overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Scope</TableHead>
                  <TableHead>Per minute</TableHead>
                  <TableHead>Per hour</TableHead>
                  <TableHead>Per day</TableHead>
                  <TableHead className="text-right">Action on breach</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {policies.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="num text-xs font-medium">{p.scope}</TableCell>
                    {(["perMinute", "perHour", "perDay"] as const).map((field) => (
                      <TableCell key={field}>
                        <Input
                          type="number"
                          min={1}
                          value={p[field]}
                          onChange={(e) =>
                            setPolicies((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, [field]: Number(e.target.value) } : x)),
                            )
                          }
                          className="num h-8 w-[110px] text-xs"
                        />
                      </TableCell>
                    ))}
                    <TableCell className="text-right">
                      <Pill tone={p.action.startsWith("block") ? "critical" : "medium"}>{p.action}</Pill>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex justify-end border-t border-border p-3">
              <Button size="sm" onClick={() => toast.success("Rate limit policies applied")}>
                Save policies
              </Button>
            </div>
          </section>
        </TabsContent>

        <TabsContent value="security" className="mt-3">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[
              ["Security headers", "HSTS, X-Frame-Options, X-Content-Type-Options and a strict Content-Security-Policy are applied by the helmet middleware."],
              ["CORS", "Allowlist of trusted origins with credentialed requests restricted to the dashboard origin."],
              ["CSRF protection", "Double-submit cookie plus per-session token required on all state-changing routes."],
              ["XSS prevention", "Output escaping everywhere; no raw HTML injection. User input sanitised before persistence."],
              ["Injection prevention", "Parameterised queries and schema validation reject payloads such as \"' OR 1=1 --\"."],
              ["Secrets", "All credentials read from environment variables; never committed and never sent to the browser."],
            ].map(([title, body]) => (
              <div key={title} className="panel p-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-success" />
                  <h3 className="text-sm font-semibold">{title}</h3>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{body}</p>
                <Pill tone="success" className="mt-3">
                  enforced
                </Pill>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}
