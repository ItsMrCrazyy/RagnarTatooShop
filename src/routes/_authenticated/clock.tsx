import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { clockIn, clockOut, getOpenShift, startOfDay } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { fmtMinutes } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Power } from "lucide-react";

export const Route = createFileRoute("/_authenticated/clock")({
  component: ClockPage,
});

type Shift = { id: string; clock_in: string; clock_out: string | null; minutes: number | null };

function ClockPage() {
  const { user } = useAuth();
  const [open, setOpen] = useState<Shift | null>(null);
  const [today, setToday] = useState<Shift[]>([]);
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!user) return;
    const [{ data: o }, { data: t }] = await Promise.all([
      supabase.from("shifts").select("*").eq("user_id", user.id).is("clock_out", null).maybeSingle(),
      supabase.from("shifts").select("*").eq("user_id", user.id).gte("clock_in", startOfDay().toISOString()).order("clock_in", { ascending: false }),
    ]);
    setOpen(o as Shift | null);
    setToday((t as Shift[]) ?? []);
  };

  useEffect(() => { load(); }, [user?.id]);
  useEffect(() => {
    const i = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(i);
  }, []);

  const elapsed = open ? Math.floor((Date.now() - new Date(open.clock_in).getTime()) / 1000) : 0;
  const hh = String(Math.floor(elapsed / 3600)).padStart(2, "0");
  const mm = String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  const action = async () => {
    if (!user) return;
    setBusy(true);
    try {
      if (open) {
        await clockOut(open.id);
        toast.success("Clocked out");
      } else {
        await clockIn(user.id);
        toast.success("Clocked in");
      }
      await load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  void tick;

  return (
    <div className="space-y-8">
      <div>
        <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Time tracking</div>
        <h1 className="text-4xl text-foreground">Clock In / Out</h1>
      </div>

      <div className={`relative overflow-hidden rounded border p-10 text-center transition ${
        open ? "border-primary/60 bg-card shadow-glow-lg" : "border-border bg-card"
      }`}>
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-10" />
        <div className="relative">
          <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
            {open ? "On shift" : "Off shift"}
          </div>
          <div className={`mt-4 font-mono text-7xl tabular-nums ${open ? "text-primary text-glow" : "text-muted-foreground"}`}>
            {open ? `${hh}:${mm}:${ss}` : "00:00:00"}
          </div>
          {open && (
            <div className="mt-2 text-sm text-muted-foreground">
              Started at <span className="font-mono text-foreground">{new Date(open.clock_in).toLocaleTimeString()}</span>
            </div>
          )}
          <Button
            disabled={busy}
            onClick={action}
            size="lg"
            className={`mt-8 h-14 px-12 text-base font-semibold uppercase tracking-widest shadow-glow ${
              open ? "bg-destructive hover:bg-destructive/90" : "bg-primary hover:bg-primary/90"
            }`}
          >
            <Power className="mr-2 h-5 w-5" /> {open ? "Clock Out" : "Clock In"}
          </Button>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm uppercase tracking-[0.25em] text-muted-foreground">Today's Shifts</h2>
        <div className="rounded border border-border bg-card">
          {today.length === 0 && (
            <div className="p-4 text-sm text-muted-foreground">No shifts logged today.</div>
          )}
          {today.map((s) => (
            <div key={s.id} className="flex items-center justify-between border-b border-border px-4 py-3 last:border-0 text-sm">
              <div className="font-mono">
                {new Date(s.clock_in).toLocaleTimeString()}
                <span className="text-muted-foreground"> → </span>
                {s.clock_out ? new Date(s.clock_out).toLocaleTimeString() : <span className="text-success">live</span>}
              </div>
              <div className="font-mono text-primary">
                {s.minutes != null ? fmtMinutes(s.minutes) : "—"}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
