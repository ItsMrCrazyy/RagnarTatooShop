import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ManagerGate } from "@/components/app/ManagerGate";
import { supabase } from "@/integrations/supabase/client";
import { fmtMinutes } from "@/lib/format";
import { startOfWeek } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/manage/attendance")({
  component: () => <ManagerGate><AttendancePage /></ManagerGate>,
});

function AttendancePage() {
  const [rows, setRows] = useState<{ name: string; minutes: number; shifts: number; live: boolean }[]>([]);
  const [recent, setRecent] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const since = startOfWeek().toISOString();
      const [{ data: profiles }, { data: shifts }] = await Promise.all([
        supabase.from("profiles").select("id, display_name"),
        supabase.from("shifts").select("user_id, minutes, clock_out").gte("clock_in", since),
      ]);
      const map = new Map<string, { name: string; minutes: number; shifts: number; live: boolean }>();
      (profiles ?? []).forEach((p) => map.set(p.id, { name: p.display_name, minutes: 0, shifts: 0, live: false }));
      (shifts ?? []).forEach((s: any) => {
        const e = map.get(s.user_id);
        if (!e) return;
        e.minutes += Number(s.minutes ?? 0);
        e.shifts += 1;
        if (!s.clock_out) e.live = true;
      });
      setRows([...map.values()].sort((a, b) => b.minutes - a.minutes));

      const { data: recentShifts } = await supabase
        .from("shifts").select("id, user_id, clock_in, clock_out, minutes")
        .order("clock_in", { ascending: false }).limit(20);
      const idToName = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
      setRecent((recentShifts ?? []).map((s: any) => ({ ...s, name: idToName.get(s.user_id) ?? "—" })));
    })();
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Management</div>
        <h1 className="text-4xl text-foreground">Attendance</h1>
        <p className="text-sm text-muted-foreground">Hours worked this week per employee.</p>
      </div>

      <div className="overflow-hidden rounded border border-border">
        <table className="w-full text-sm">
          <thead className="bg-secondary text-xs uppercase tracking-widest text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left">Employee</th>
              <th className="px-4 py-3 text-right">Shifts</th>
              <th className="px-4 py-3 text-right">Worked</th>
              <th className="px-4 py-3 text-left">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className="border-t border-border">
                <td className="px-4 py-3 text-foreground">{r.name}</td>
                <td className="px-4 py-3 text-right font-mono">{r.shifts}</td>
                <td className="px-4 py-3 text-right font-mono text-primary">{fmtMinutes(r.minutes)}</td>
                <td className="px-4 py-3">
                  {r.live ? (
                    <span className="inline-flex items-center gap-1 rounded border border-success/40 bg-success/10 px-2 py-0.5 text-xs text-success">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" /> ON SHIFT
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">off</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h2 className="mb-3 text-sm uppercase tracking-[0.25em] text-muted-foreground">Recent shifts</h2>
        <div className="overflow-hidden rounded border border-border">
          <table className="w-full text-sm">
            <thead className="bg-secondary text-xs uppercase tracking-widest text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-left">Employee</th>
                <th className="px-4 py-2 text-left">Clock In</th>
                <th className="px-4 py-2 text-left">Clock Out</th>
                <th className="px-4 py-2 text-right">Duration</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((s) => (
                <tr key={s.id} className="border-t border-border">
                  <td className="px-4 py-2">{s.name}</td>
                  <td className="px-4 py-2 font-mono text-xs">{new Date(s.clock_in).toLocaleString()}</td>
                  <td className="px-4 py-2 font-mono text-xs">
                    {s.clock_out ? new Date(s.clock_out).toLocaleString() : <span className="text-success">live</span>}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-primary">
                    {s.minutes != null ? fmtMinutes(s.minutes) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
