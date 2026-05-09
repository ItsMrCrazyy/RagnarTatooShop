import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { fmtMinutes, fmtMoney, dayName, todayDow } from "@/lib/format";
import { startOfDay, startOfWeek, startOfMonth, getOpenShift } from "@/lib/queries";
import { Receipt, Timer, DollarSign, Users, Calendar } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const { user, displayName, isManager } = useAuth();
  const [stats, setStats] = useState({
    todayEarnings: 0, todayCustomers: 0, todayMin: 0,
    weekEarnings: 0, monthEarnings: 0,
    onlineCount: 0, dailyRevenue: 0,
  });
  const [openShift, setOpenShift] = useState<{ clock_in: string } | null>(null);
  const [recent, setRecent] = useState<{ id: string; amount: number; payment_method: string; created_at: string; custom_label: string | null }[]>([]);
  const [todaySched, setTodaySched] = useState<string>("—");

  useEffect(() => {
    if (!user) return;
    (async () => {
      const today = startOfDay().toISOString();
      const week = startOfWeek().toISOString();
      const month = startOfMonth().toISOString();

      const [open, todayChecks, weekChecks, monthChecks, todayShifts, recentChecks, sched] = await Promise.all([
        getOpenShift(user.id),
        supabase.from("checks").select("amount, customer_count").eq("artist_id", user.id).gte("created_at", today),
        supabase.from("checks").select("amount").eq("artist_id", user.id).gte("created_at", week),
        supabase.from("checks").select("amount").eq("artist_id", user.id).gte("created_at", month),
        supabase.from("shifts").select("minutes").eq("user_id", user.id).gte("clock_in", today),
        supabase.from("checks").select("id, amount, payment_method, created_at, custom_label").eq("artist_id", user.id).order("created_at", { ascending: false }).limit(5),
        supabase.from("global_schedule").select("*").eq("day_of_week", todayDow()).maybeSingle(),
      ]);

      const sum = (rows: any[] | null, k: string) => (rows ?? []).reduce((a, r) => a + Number(r[k] ?? 0), 0);

      setOpenShift(open);
      setRecent(recentChecks.data ?? []);
      setTodaySched(
        sched.data?.closed
          ? "Closed"
          : sched.data
            ? `${sched.data.open_time?.slice(0,5)} – ${sched.data.close_time?.slice(0,5)}`
            : "—",
      );

      let manager = { onlineCount: 0, dailyRevenue: 0 };
      if (isManager) {
        const [{ count: online }, { data: dayRev }] = await Promise.all([
          supabase.from("shifts").select("id", { count: "exact", head: true }).is("clock_out", null),
          supabase.from("checks").select("amount").gte("created_at", today),
        ]);
        manager = { onlineCount: online ?? 0, dailyRevenue: sum(dayRev, "amount") };
      }

      setStats({
        todayEarnings: sum(todayChecks.data, "amount"),
        todayCustomers: sum(todayChecks.data, "customer_count"),
        todayMin: sum(todayShifts.data, "minutes"),
        weekEarnings: sum(weekChecks.data, "amount"),
        monthEarnings: sum(monthChecks.data, "amount"),
        ...manager,
      });
    })();
  }, [user?.id, isManager]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Welcome back</div>
          <h1 className="text-4xl text-foreground">{displayName || "Artist"}</h1>
        </div>
        <div className="rounded border border-border bg-card px-4 py-2 text-sm">
          <span className="text-muted-foreground">Today · {dayName(todayDow())} · </span>
          <span className="font-mono text-primary">{todaySched}</span>
        </div>
      </div>

      {/* Stat tiles */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={DollarSign} label="Today's Earnings" value={fmtMoney(stats.todayEarnings)} accent />
        <Stat icon={Users} label="Customers Today" value={String(stats.todayCustomers)} />
        <Stat icon={Timer} label="Hours Today" value={fmtMinutes(stats.todayMin)} />
        <Stat icon={Calendar} label="Week / Month" value={`${fmtMoney(stats.weekEarnings)} · ${fmtMoney(stats.monthEarnings)}`} small />
      </div>

      {isManager && (
        <div>
          <h2 className="mb-3 text-sm uppercase tracking-[0.25em] text-muted-foreground">Shop pulse</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Stat icon={Users} label="Employees online" value={String(stats.onlineCount)} accent />
            <Stat icon={DollarSign} label="Today's revenue (shop)" value={fmtMoney(stats.dailyRevenue)} accent />
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded border border-border bg-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm uppercase tracking-[0.25em] text-muted-foreground">Shift</h3>
            <Link
              to="/clock"
              className="rounded bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground shadow-glow hover:bg-primary/90"
            >
              {openShift ? "Clock Out" : "Clock In"}
            </Link>
          </div>
          {openShift ? (
            <p className="text-sm text-foreground">
              On shift since <span className="font-mono text-primary">{new Date(openShift.clock_in).toLocaleTimeString()}</span>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">You are not clocked in.</p>
          )}
        </div>

        <div className="rounded border border-border bg-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm uppercase tracking-[0.25em] text-muted-foreground">Recent Checks</h3>
            <Link to="/checkout" className="text-xs text-primary hover:underline">New check →</Link>
          </div>
          {recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">No transactions yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {recent.map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <div className="text-foreground">{c.custom_label || "Service"}</div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(c.created_at).toLocaleString()} · {c.payment_method}
                    </div>
                  </div>
                  <div className="font-mono text-primary">{fmtMoney(Number(c.amount))}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({
  icon: Icon, label, value, accent, small,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string; value: string; accent?: boolean; small?: boolean;
}) {
  return (
    <div className={`rounded border bg-card p-4 ${accent ? "border-primary/40 shadow-glow" : "border-border"}`}>
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        <Icon className="h-3 w-3" /> {label}
      </div>
      <div className={`mt-2 font-mono text-foreground ${small ? "text-lg" : "text-3xl"} ${accent ? "text-primary" : ""}`}>
        {value}
      </div>
    </div>
  );
}
