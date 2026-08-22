import { Pause, Play, Trash2, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pill, type Tone } from "@/components/badges";
import { useRealtime } from "@/context/realtime-context";
import { clockTime } from "@/lib/format";

const toneFor = (severity: string): Tone =>
  severity === "critical" ? "critical" : severity === "high" ? "high" : severity === "medium" ? "medium" : "neutral";

/** Live Security Events feed — rows arrive over Supabase Realtime, never a timer. */
export function LiveFeed({ height = 380 }: { height?: number }) {
  const { events, paused, setPaused, clear, status, eventCount } = useRealtime();

  return (
    <section className="panel flex flex-col p-4">
      <header className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Radio className="size-4 text-primary" />
            Live security events
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Postgres change stream · <span className="num">{eventCount}</span> received this session
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setPaused(!paused)}>
            {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
            {paused ? "Resume" : "Pause"}
          </Button>
          <Button variant="ghost" size="icon" aria-label="Clear feed" onClick={clear}>
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </header>

      <div style={{ height }} className="space-y-2 overflow-y-auto pr-1">
        {events.length === 0 ? (
          <div className="grid h-full place-items-center rounded-md border border-dashed border-border text-center text-xs text-muted-foreground">
            <div className="px-6">
              <p>{status === "live" ? "Subscribed — waiting for the next event." : "Connecting to the event stream…"}</p>
              <p className="mt-1">Send traffic from the Test Lab or the ingest endpoint to see rows appear here.</p>
            </div>
          </div>
        ) : (
          events.map((event) => (
            <article key={event.id} className="rounded-md border border-border bg-card/60 p-2.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium">{event.title}</p>
                <Pill tone={toneFor(event.severity)}>{event.kind}</Pill>
              </div>
              <p className="mt-1 truncate text-[11px] text-muted-foreground">{event.detail}</p>
              <p className="num mt-1 text-[10px] uppercase text-muted-foreground">{clockTime(event.at)}</p>
            </article>
          ))
        )}
      </div>
      {paused ? (
        <p className="mt-2 text-[11px] text-warning">
          Feed paused — backend monitoring and detection keep running.
        </p>
      ) : null}
    </section>
  );
}
