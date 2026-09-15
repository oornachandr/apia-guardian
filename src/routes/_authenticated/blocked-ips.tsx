import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, ShieldBan, ShieldOff } from "lucide-react";
import { PageHeader } from "@/layouts/console-layout";
import { Pill } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { blockIp, unblockIp } from "@/lib/actions.functions";
import { queryKeys, useBlockedIps } from "@/lib/queries";
import { relativeTime } from "@/lib/format";
import { useAuth } from "@/context/auth-context";

export const Route = createFileRoute("/_authenticated/blocked-ips")({
  head: () => ({
    meta: [
      { title: "Blocked IPs — Sentinel" },
      { name: "description", content: "Manage the persistent IP denylist: automatic policy blocks, manual blocks with expiry, hit counts and admin unblock." },
      { property: "og:title", content: "Blocked IPs — Sentinel" },
      { property: "og:description", content: "Persistent IP denylist with expiry and unblock." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BlockedIpsPage,
});

function BlockedIpsPage() {
  const { data, isLoading, isError, error } = useBlockedIps();
  const { isStaff } = useAuth();
  const queryClient = useQueryClient();
  const block = useServerFn(blockIp);
  const unblock = useServerFn(unblockIp);
  const [form, setForm] = useState({ ip: "", reason: "", minutes: "60", permanent: false });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.blocked });
    void queryClient.invalidateQueries({ queryKey: queryKeys.metrics });
  };

  const blockMutation = useMutation({
    mutationFn: () =>
      block({
        data: {
          ip: form.ip.trim(),
          reason: form.reason.trim(),
          permanent: form.permanent,
          ...(form.permanent ? {} : { minutes: Math.max(1, Number(form.minutes) || 60) }),
        },
      }),
    onSuccess: () => {
      toast.success(`Blocked ${form.ip}`);
      setForm({ ip: "", reason: "", minutes: "60", permanent: false });
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const unblockMutation = useMutation({
    mutationFn: (id: string) => unblock({ data: { id } }),
    onSuccess: () => {
      toast.success("IP unblocked");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rows = data ?? [];
  const isActive = (r: (typeof rows)[number]) =>
    r.active && (r.permanent || !r.expires_at || new Date(r.expires_at).getTime() > Date.now());

  return (
    <>
      <PageHeader
        title="IP denylist"
        description="Blocks written by the rate-limit policy engine and by analysts. Expiry is stored on the row; expired blocks stop counting automatically."
        actions={<Pill tone="neutral">{rows.filter(isActive).length} active</Pill>}
      />

      <div className="grid gap-3 lg:grid-cols-[320px_1fr]">
        <form
          className="panel h-fit space-y-3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (form.ip.trim().length < 3 || form.reason.trim().length < 3) {
              toast.error("Enter a valid IP and a reason of at least 3 characters");
              return;
            }
            blockMutation.mutate();
          }}
        >
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <ShieldBan className="size-4 text-critical" />
            Block an address
          </h3>
          <div>
            <Label htmlFor="ip" className="text-xs">IP address</Label>
            <Input id="ip" value={form.ip} onChange={(e) => setForm((f) => ({ ...f, ip: e.target.value }))} className="mt-1.5 num" placeholder="203.0.113.24" maxLength={64} />
          </div>
          <div>
            <Label htmlFor="reason" className="text-xs">Reason</Label>
            <Input id="reason" value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} className="mt-1.5" placeholder="Credential stuffing from single ASN" maxLength={200} />
          </div>
          <div className="flex items-center justify-between rounded-md border border-border p-2.5">
            <Label htmlFor="permanent" className="text-xs">Permanent block</Label>
            <Switch id="permanent" checked={form.permanent} onCheckedChange={(v) => setForm((f) => ({ ...f, permanent: v }))} />
          </div>
          {!form.permanent ? (
            <div>
              <Label htmlFor="minutes" className="text-xs">Expires in (minutes)</Label>
              <Input id="minutes" type="number" min={1} max={525600} value={form.minutes} onChange={(e) => setForm((f) => ({ ...f, minutes: e.target.value }))} className="mt-1.5 num" />
            </div>
          ) : null}
          <Button type="submit" className="w-full" disabled={!isStaff || blockMutation.isPending}>
            {blockMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            Block address
          </Button>
          {!isStaff ? <p className="text-[11px] text-muted-foreground">Analyst or admin role required.</p> : null}
        </form>

        <div className="panel p-4">
          {isError ? <p className="text-sm text-critical">Failed to load blocks: {error.message}</p> : null}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>IP</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Hits</TableHead>
                  <TableHead>Blocked</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-xs text-muted-foreground">
                      {isLoading ? "Loading denylist…" : "No IP has been blocked yet."}
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="num text-xs">{r.ip}</TableCell>
                      <TableCell className="max-w-[240px] truncate text-xs">{r.reason}</TableCell>
                      <TableCell className="text-xs">
                        <Pill tone={r.source === "manual" ? "neutral" : "high"}>{r.source}</Pill>
                      </TableCell>
                      <TableCell className="num text-xs">{r.hits}</TableCell>
                      <TableCell className="num text-xs text-muted-foreground">{relativeTime(r.blocked_at)}</TableCell>
                      <TableCell className="num text-xs text-muted-foreground">
                        {r.permanent ? "never" : r.expires_at ? new Date(r.expires_at).toLocaleString() : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {isActive(r) ? (
                          <Button size="sm" variant="outline" disabled={!isStaff || unblockMutation.isPending} onClick={() => unblockMutation.mutate(r.id)}>
                            <ShieldOff className="size-3.5" />
                            Unblock
                          </Button>
                        ) : (
                          <Pill tone="neutral">inactive</Pill>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </>
  );
}
