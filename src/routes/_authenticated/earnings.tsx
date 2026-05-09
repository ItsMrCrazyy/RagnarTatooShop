import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { startOfDay, startOfWeek, startOfMonth } from "@/lib/queries";
import { fmtMinutes, fmtMoney } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/earnings")({
  component: EarningsPage,
});

function EarningsPage() {
  const { user } = useAuth();
  const [data, setData] = useState({
    today: { e: 0, c: 0, m: 0 },
    week: { e: 0, c: 0, m: 0 },
    month: { e: 0, c: 0, m: 0 },
    list: [] as { id: string; created_at: string; amount: number; payment_method: string; custom_label: string | null; customer_count: number }[],
  });

  useEffect(() => {
    if (!user) return;
    (async () => {
      const today = startOfDay().toISOString();
      const week = startOfWeek().toISOString();
      const month = startOfMonth().toISOString();

      const fetchRange = async (since: string) => {
        const [c, s] = await Promise.all([
          supabase.from("checks").select("amount, customer_count").eq("artist_id", user.id).gte("created_at", since),
          supabase.from("shifts").select("minutes").eq("user_id", user.id).gte("clock_in", since),
        ]);
        const e = (c.data ?? []).reduce((a, r) => a + Number(r.amount), 0);
        const cust = (c.data ?? []).reduce((a, r) => a + Number(r.customer_count), 0);
        const min = (s.data ?? []).reduce((a, r) => a + Number(r.minutes ?? 0), 0);
        return { e, c: cust, m: min };
      };

      const [t, w, m, list] = await Promise.all([
        fetchRange(today), fetchRange(week), fetchRange(month),
        supabase.from("checks").select("*").eq("artist_id", user.id).order("created_at", { ascending: false }).limit(50),
      ]);

      setData({ today: t, week: w, month: m, list: (list.data as any) ?? [] });
    })();
  }, [user?.id]);

  return (
    <div className="space-y-8">
      <div>
        <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Personal performance</div>
        <h1 className="text-4xl text-foreground">My Earnings</h1>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {(["today", "week", "month"] as const).map((k) => (
          <div key={k} className="rounded border border-border bg-card p-5">
            <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">{k}</div>
            <div className="mt-2 font-mono text-3xl text-primary text-glow">{fmtMoney(data[k].e)}</div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-muted-foreground">Customers</div>
                <div className="font-mono text-foreground">{data[k].c}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Hours</div>
                <div className="font-mono text-foreground">{fmtMinutes(data[k].m)}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div>
        <h2 className="mb-3 text-sm uppercase tracking-[0.25em] text-muted-foreground">Recent transactions</h2>
        <div className="overflow-hidden rounded border border-border">
          <table className="w-full text-sm">
            <thead className="bg-secondary text-xs uppercase tracking-widest text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Service</th>
                <th className="px-4 py-3 text-right">Customers</th>
                <th className="px-4 py-3 text-left">Pay</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {data.list.length === 0 && (
                <tr><td className="px-4 py-6 text-center text-muted-foreground" colSpan={5}>No transactions yet.</td></tr>
              )}
              {data.list.map((c) => (
                <tr key={c.id} className="border-t border-border">
                  <td className="px-4 py-2 text-xs text-muted-foreground">{new Date(c.created_at).toLocaleString()}</td>
                  <td className="px-4 py-2">{c.custom_label || "—"}</td>
                  <td className="px-4 py-2 text-right font-mono">{c.customer_count}</td>
                  <td className="px-4 py-2 text-xs uppercase">{c.payment_method}</td>
                  <td className="px-4 py-2 text-right font-mono text-primary">{fmtMoney(Number(c.amount))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
