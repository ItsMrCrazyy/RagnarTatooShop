import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, Calendar, Timer, DollarSign, Receipt,
  Users, ClipboardList, CalendarCog, TrendingUp, Tag, LogOut,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fmtMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const employeeNav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/schedule", label: "Schedule", icon: Calendar },
  { to: "/clock", label: "Clock In/Out", icon: Timer },
  { to: "/earnings", label: "My Earnings", icon: DollarSign },
  { to: "/checkout", label: "Checkout", icon: Receipt },
] as const;

const managerNav = [
  { to: "/manage/employees", label: "Employees", icon: Users },
  { to: "/manage/attendance", label: "Attendance", icon: ClipboardList },
  { to: "/manage/schedule", label: "Schedule Editor", icon: CalendarCog },
  { to: "/manage/revenue", label: "Revenue", icon: TrendingUp },
  { to: "/manage/prices", label: "Prices", icon: Tag },
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const { displayName, roles, isManager, signOut } = useAuth();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const [openShift, setOpenShift] = useState<{ id: string; clock_in: string } | null>(null);
  const [elapsed, setElapsed] = useState(0);

  const refreshShift = async () => {
    const { data } = await supabase
      .from("shifts")
      .select("id, clock_in")
      .is("clock_out", null)
      .order("clock_in", { ascending: false })
      .limit(1)
      .maybeSingle();
    setOpenShift(data ?? null);
  };

  useEffect(() => {
    refreshShift();
    const t = setInterval(() => {
      if (openShift) {
        setElapsed(Math.floor((Date.now() - new Date(openShift.clock_in).getTime()) / 60000));
      }
    }, 5000);
    return () => clearInterval(t);
  }, [openShift?.id]);

  useEffect(() => {
    if (openShift) {
      setElapsed(Math.floor((Date.now() - new Date(openShift.clock_in).getTime()) / 60000));
    } else {
      setElapsed(0);
    }
  }, [openShift?.clock_in]);

  const roleLabel = roles[0]?.replace("_", " ") ?? "employee";

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* Sidebar */}
      <aside className="hidden w-60 flex-col border-r border-border bg-sidebar md:flex">
        <div className="px-6 py-6">
          <Link to="/dashboard" className="font-display text-2xl tracking-widest text-primary text-glow">
            Ragnar
          </Link>
          <div className="mt-1 text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
            Tattoo Shop Panel
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3">
          <SectionLabel>Employee</SectionLabel>
          {employeeNav.map((it) => (
            <NavLink key={it.to} to={it.to} active={path === it.to} icon={it.icon}>
              {it.label}
            </NavLink>
          ))}

          {isManager && (
            <>
              <SectionLabel className="mt-6">Management</SectionLabel>
              {managerNav.map((it) => (
                <NavLink key={it.to} to={it.to} active={path === it.to} icon={it.icon}>
                  {it.label}
                </NavLink>
              ))}
            </>
          )}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <div className="px-2 py-2">
            <div className="truncate text-sm font-medium text-foreground">{displayName || "—"}</div>
            <div className="text-[10px] uppercase tracking-widest text-primary">{roleLabel}</div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-muted-foreground hover:text-foreground"
            onClick={signOut}
          >
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </Button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b border-border bg-background/80 px-4 backdrop-blur md:px-6">
          <div className="md:hidden font-display text-xl tracking-widest text-primary">Ragnar</div>
          <div className="ml-auto flex items-center gap-3">
            {openShift ? (
              <div className="flex items-center gap-2 rounded border border-success/40 bg-success/10 px-3 py-1 text-xs">
                <span className="h-2 w-2 animate-pulse rounded-full bg-success" />
                <span className="font-mono text-success">ON SHIFT · {fmtMinutes(elapsed)}</span>
              </div>
            ) : (
              <div className="rounded border border-border bg-secondary px-3 py-1 text-xs text-muted-foreground">
                Off shift
              </div>
            )}
            <Link
              to="/clock"
              className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-glow hover:bg-primary/90"
            >
              {openShift ? "Clock Out" : "Clock In"}
            </Link>
          </div>
        </header>

        {/* Mobile nav strip */}
        <div className="flex gap-1 overflow-x-auto border-b border-border bg-sidebar px-2 py-2 md:hidden">
          {[...employeeNav, ...(isManager ? managerNav : [])].map((it) => (
            <Link
              key={it.to}
              to={it.to}
              className={cn(
                "shrink-0 rounded px-3 py-1 text-xs",
                path === it.to ? "bg-primary text-primary-foreground" : "text-muted-foreground",
              )}
            >
              {it.label}
            </Link>
          ))}
        </div>

        <main className="flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}

function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground", className)}>
      {children}
    </div>
  );
}

function NavLink({
  to, children, active, icon: Icon,
}: {
  to: string; children: ReactNode; active: boolean;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Link
      to={to}
      className={cn(
        "group flex items-center gap-3 rounded px-3 py-2 text-sm font-medium transition",
        active
          ? "bg-primary/15 text-primary border-l-2 border-primary"
          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground border-l-2 border-transparent",
      )}
    >
      <Icon className="h-4 w-4" />
      {children}
    </Link>
  );
}
