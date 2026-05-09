import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { dayName, todayDow } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/schedule")({
  component: SchedulePage,
});

type Row = { day_of_week: number; open_time: string | null; close_time: string | null; closed: boolean };

function SchedulePage() {
  const { user } = useAuth();
  const [global, setGlobal] = useState<Row[]>([]);
  const [overrides, setOverrides] = useState<Row[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [g, o] = await Promise.all([
        supabase.from("global_schedule").select("*").order("day_of_week"),
        supabase.from("schedule_overrides").select("day_of_week, open_time, close_time, off").eq("user_id", user.id),
      ]);
      setGlobal((g.data as Row[]) ?? []);
      setOverrides(((o.data as any[]) ?? []).map((r) => ({ ...r, closed: r.off })));
    })();
  }, [user?.id]);

  const days = Array.from({ length: 7 }, (_, i) => {
    const reorder = (i + 1) % 7; // start Monday
    return reorder;
  });
  const today = todayDow();

  const rowFor = (d: number) => {
    const o = overrides.find((x) => x.day_of_week === d);
    if (o) return { ...o, source: "personal" as const };
    const g = global.find((x) => x.day_of_week === d);
    return g ? { ...g, source: "shop" as const } : null;
  };

  const fmt = (t: string | null) => (t ? t.slice(0, 5) : "—");

  return (
    <div className="space-y-8">
      <div>
        <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Working hours</div>
        <h1 className="text-4xl text-foreground">Schedule</h1>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">
          Your weekly hours. Personal overrides set by management replace the shop default.
        </p>
      </div>

      <div className="overflow-hidden rounded border border-border">
        <table className="w-full text-sm">
          <thead className="bg-secondary text-xs uppercase tracking-widest text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left">Day</th>
              <th className="px-4 py-3 text-left">Hours</th>
              <th className="px-4 py-3 text-left">Source</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => {
              const r = rowFor(d);
              const isToday = d === today;
              return (
                <tr key={d} className={`border-t border-border ${isToday ? "bg-primary/5" : ""}`}>
                  <td className="px-4 py-3">
                    <span className={isToday ? "font-semibold text-primary" : "text-foreground"}>
                      {dayName(d)}
                    </span>
                    {isToday && <span className="ml-2 rounded bg-primary/15 px-2 py-0.5 text-[10px] text-primary">TODAY</span>}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {!r || r.closed ? (
                      <span className="text-muted-foreground">Closed</span>
                    ) : (
                      <span className="text-foreground">{fmt(r.open_time)} – {fmt(r.close_time)}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {r?.source === "personal" ? (
                      <span className="rounded border border-primary/40 bg-primary/10 px-2 py-0.5 text-primary">Personal</span>
                    ) : (
                      <span className="text-muted-foreground">Shop default</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
