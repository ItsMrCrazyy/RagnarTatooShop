import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ManagerGate } from "@/components/app/ManagerGate";
import { supabase } from "@/integrations/supabase/client";
import { fmtMoney, dayShort } from "@/lib/format";
import { startOfDay, startOfWeek, startOfMonth } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/manage/revenue")({
  component: () => <ManagerGate><RevenuePage /></ManagerGate>,
});

function RevenuePage() {
  const [totals, setTotals] = useState({ today: 0, week: 0, month: 0, cash: 0, card: 0 });
  const [byArtist, setByArtist] = useState<{ name: string; total: number; count: number }[]>([]);
  const [byDay, setByDay] = useState<{ day: number; total: number }[]>([]);

  useEffect(() => {
    (async () => {
      const today = startOfDay().toISOString();
      const week = startOfWeek().toISOString();
      const month = startOfMonth().toISOString();

      const [todayR, weekR, monthR, profiles] = await Promise.all([
        supabase.from("checks").select("amount, payment_method").gte("created_at", today),
        supabase.from("checks").select("amount").gte("created_at", week),
        supabase.from("checks").select("amount, artist_id, created_at, payment_method").gte("created_at", month),
        supabase.from("profiles").select("id, display_name"),
      ]);

      const sum = (rows: any[] | null, k = "amount") => (rows ?? []).reduce((a, r) => a + Number(r[k]), 0);
      const cash = (todayR.data ?? []).filter((r) => r.payment_method === "cash").reduce((a, r) => a + Number(r.amount), 0);
      const card = (todayR.data ?? []).filter((r) => r.payment_method === "card").reduce((a, r) => a + Number(r.amount), 0);

      setTotals({
        today: sum(todayR.data),
        week: sum(weekR.data),
        month: sum(monthR.data),
        cash, card,
      });

      const nameOf = new Map((profiles.data ?? []).map((p) => [p.id, p.display_name]));
      const map = new Map<string, { name: string; total: number; count: number }>();
      (monthR.data ?? []).forEach((r: any) => {
        const name = nameOf.get(r.artist_id) ?? "—";
        const e = map.get(r.artist_id) ?? { name, total: 0, count: 0 };
        e.total += Number(r.amount); e.count += 1;
        map.set(r.artist_id, e);
      });
      setByArtist([...map.values()].sort((a, b) => b.total - a.total));

      const days = new Map<number, number>();
      (monthR.data ?? []).forEach((r: any) => {
        const d = new Date(r.created_at).getDay();
        days.set(d, (days.get(d) ?? 0) + Number(r.amount));
      });
      setByDay([0,1,2,3,4,5,6].map((d) => ({ day: d, total: days.get(d) ?? 0 })));
    })();
  }, []);

  const max = Math.max(1, ...byDay.map((d) => d.total));

  return (
    <div className="space-y-8">
      <div>
        <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Management</div>
        <h1 className="text-4xl text-foreground">Revenue</h1>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Tile label="Today" value={totals.today} accent />
        <Tile label="This Week" value={totals.week} />
        <Tile label="This Month" value={totals.month} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded border border-border bg-card p-6">
          <h3 className="mb-4 text-sm uppercase tracking-[0.25em] text-muted-foreground">Today · Cash vs Card</h3>
          <div className="space-y-3">
            <Bar label="Cash" amount={totals.cash} max={Math.max(totals.cash, totals.card, 1)} />
            <Bar label="Card" amount={totals.card} max={Math.max(totals.cash, totals.card, 1)} />
          </div>
        </div>

        <div className="rounded border border-border bg-card p-6">
          <h3 className="mb-4 text-sm uppercase tracking-[0.25em] text-muted-foreground">Busiest days (this month)</h3>
          <div className="flex h-40 items-end gap-2">
            {byDay.map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
                <div className="text-[10px] font-mono text-muted-foreground">{fmtMoney(d.total)}</div>
                <div
                  className="w-full bg-gradient-to-t from-primary/30 to-primary rounded-t shadow-glow"
                  style={{ height: `${(d.total / max) * 100}%`, minHeight: 4 }}
                />
                <div className="text-[10px] uppercase text-muted-foreground">{dayShort(d.day)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div>
        <h3 className="mb-3 text-sm uppercase tracking-[0.25em] text-muted-foreground">Top performers (month)</h3>
        <div className="overflow-hidden rounded border border-border">
          <table className="w-full text-sm">
            <thead className="bg-secondary text-xs uppercase tracking-widest text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Artist</th>
                <th className="px-4 py-3 text-right">Checks</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {byArtist.map((a) => (
                <tr key={a.name} className="border-t border-border">
                  <td className="px-4 py-3">{a.name}</td>
                  <td className="px-4 py-3 text-right font-mono">{a.count}</td>
                  <td className="px-4 py-3 text-right font-mono text-primary">{fmtMoney(a.total)}</td>
                </tr>
              ))}
              {byArtist.length === 0 && (
                <tr><td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">No data yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className={`rounded border bg-card p-5 ${accent ? "border-primary/40 shadow-glow" : "border-border"}`}>
      <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">{label}</div>
      <div className={`mt-2 font-mono text-3xl ${accent ? "text-primary text-glow" : "text-foreground"}`}>
        {fmtMoney(value)}
      </div>
    </div>
  );
}

function Bar({ label, amount, max }: { label: string; amount: number; max: number }) {
  const pct = (amount / max) * 100;
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="uppercase tracking-widest text-muted-foreground">{label}</span>
        <span className="font-mono text-foreground">{fmtMoney(amount)}</span>
      </div>
      <div className="h-3 overflow-hidden rounded bg-secondary">
        <div className="h-full bg-gradient-to-r from-primary/40 to-primary shadow-glow" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
