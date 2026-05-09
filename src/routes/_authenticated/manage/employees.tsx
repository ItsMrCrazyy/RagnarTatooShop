import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ManagerGate } from "@/components/app/ManagerGate";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useAuth, type AppRole } from "@/lib/auth";

const ROLES: AppRole[] = ["owner", "manager", "tattoo_artist", "bodyguard", "admin"];

export const Route = createFileRoute("/_authenticated/manage/employees")({
  component: () => <ManagerGate><EmployeesPage /></ManagerGate>,
});

type Emp = { id: string; display_name: string; created_at: string; roles: AppRole[] };

function EmployeesPage() {
  const { isOwner } = useAuth();
  const [list, setList] = useState<Emp[]>([]);

  const load = async () => {
    const [{ data: profiles }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at"),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    const byUser = new Map<string, AppRole[]>();
    (roles ?? []).forEach((r) => {
      const arr = byUser.get(r.user_id) ?? [];
      arr.push(r.role as AppRole);
      byUser.set(r.user_id, arr);
    });
    setList((profiles ?? []).map((p) => ({ ...p, roles: byUser.get(p.id) ?? [] })));
  };

  useEffect(() => { load(); }, []);

  const setPrimaryRole = async (uid: string, role: AppRole) => {
    await supabase.from("user_roles").delete().eq("user_id", uid);
    const { error } = await supabase.from("user_roles").insert({ user_id: uid, role });
    if (error) return toast.error(error.message);
    toast.success("Role updated");
    load();
  };

  const fire = async (uid: string) => {
    if (!confirm("Remove all roles for this employee? They lose access until re-hired.")) return;
    const { error } = await supabase.from("user_roles").delete().eq("user_id", uid);
    if (error) return toast.error(error.message);
    toast.success("Employee removed from staff");
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Management</div>
        <h1 className="text-4xl text-foreground">Employees</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          New signups join as Bodyguard. Change roles to assign responsibilities.
        </p>
      </div>

      <div className="overflow-hidden rounded border border-border">
        <table className="w-full text-sm">
          <thead className="bg-secondary text-xs uppercase tracking-widest text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left">Name</th>
              <th className="px-4 py-3 text-left">Joined</th>
              <th className="px-4 py-3 text-left">Role</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.map((e) => {
              const primary = e.roles[0] ?? "bodyguard";
              return (
                <tr key={e.id} className="border-t border-border">
                  <td className="px-4 py-3 font-medium text-foreground">{e.display_name}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {new Date(e.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <Select value={primary} onValueChange={(v) => setPrimaryRole(e.id, v as AppRole)}>
                      <SelectTrigger className="h-8 w-44"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ROLES.map((r) => (
                          <SelectItem key={r} value={r} disabled={!isOwner && (r === "owner" || r === "admin")}>
                            {r.replace("_", " ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm" variant="ghost"
                      onClick={() => fire(e.id)}
                      className="text-destructive hover:bg-destructive/10"
                    >
                      Fire
                    </Button>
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
