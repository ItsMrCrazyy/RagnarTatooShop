import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ManagerGate } from "@/components/app/ManagerGate";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { dayName } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/manage/schedule")({
  component: () => <ManagerGate><ScheduleEditor /></ManagerGate>,
});

type GRow = { day_of_week: number; open_time: string | null; close_time: string | null; closed: boolean };
type ORow = { day_of_week: number; open_time: string | null; close_time: string | null; off: boolean };

function ScheduleEditor() {
  const [global, setGlobal] = useState<GRow[]>([]);
  const [employees, setEmployees] = useState<{ id: string; display_name: string }[]>([]);
  const [empId, setEmpId] = useState<string>("");
  const [overrides, setOverrides] = useState<ORow[]>([]);

  const loadGlobal = async () => {
    const { data } = await supabase.from("global_schedule").select("*").order("day_of_week");
    setGlobal((data as GRow[]) ?? []);
  };
  const loadEmployees = async () => {
    const { data } = await supabase.from("profiles").select("id, display_name").order("display_name");
    setEmployees(data ?? []);
  };
  const loadOverrides = async (uid: string) => {
    if (!uid) { setOverrides([]); return; }
    const { data } = await supabase.from("schedule_overrides").select("day_of_week, open_time, close_time, off").eq("user_id", uid);
    setOverrides((data as ORow[]) ?? []);
  };

  useEffect(() => { loadGlobal(); loadEmployees(); }, []);
  useEffect(() => { loadOverrides(empId); }, [empId]);

  const saveGlobalRow = async (r: GRow) => {
    const { error } = await supabase.from("global_schedule").upsert(r, { onConflict: "day_of_week" });
    if (error) return toast.error(error.message);
    toast.success(`${dayName(r.day_of_week)} saved`);
  };

  const setOverride = async (dow: number, patch: Partial<ORow>) => {
    if (!empId) return;
    const existing = overrides.find((o) => o.day_of_week === dow);
    const merged: ORow = {
      day_of_week: dow,
      open_time: patch.open_time ?? existing?.open_time ?? null,
      close_time: patch.close_time ?? existing?.close_time ?? null,
      off: patch.off ?? existing?.off ?? false,
    };
    const { error } = await supabase.from("schedule_overrides").upsert(
      { user_id: empId, ...merged }, { onConflict: "user_id,day_of_week" },
    );
    if (error) return toast.error(error.message);
    loadOverrides(empId);
  };

  const clearOverride = async (dow: number) => {
    await supabase.from("schedule_overrides").delete().eq("user_id", empId).eq("day_of_week", dow);
    loadOverrides(empId);
  };

  return (
    <div className="space-y-10">
      <div>
        <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Management</div>
        <h1 className="text-4xl text-foreground">Schedule Editor</h1>
      </div>

      <section>
        <h2 className="mb-3 text-sm uppercase tracking-[0.25em] text-muted-foreground">Shop default hours</h2>
        <div className="overflow-hidden rounded border border-border">
          {global.map((r, i) => (
            <GlobalRowEditor
              key={r.day_of_week}
              row={r}
              onChange={(nr) => {
                const copy = [...global]; copy[i] = nr; setGlobal(copy);
              }}
              onSave={() => saveGlobalRow(global[i])}
            />
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-sm uppercase tracking-[0.25em] text-muted-foreground">Employee overrides</h2>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Employee</span>
            <Select value={empId} onValueChange={setEmpId}>
              <SelectTrigger className="w-56"><SelectValue placeholder="Select…" /></SelectTrigger>
              <SelectContent>
                {employees.map((e) => <SelectItem key={e.id} value={e.id}>{e.display_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {!empId ? (
          <div className="rounded border border-dashed border-border bg-card/40 p-8 text-center text-sm text-muted-foreground">
            Pick an employee to set custom hours.
          </div>
        ) : (
          <div className="overflow-hidden rounded border border-border">
            {[1,2,3,4,5,6,0].map((dow) => {
              const o = overrides.find((x) => x.day_of_week === dow);
              return (
                <div key={dow} className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 last:border-0">
                  <div className="w-28 font-medium">{dayName(dow)}</div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground">Off</span>
                    <Switch
                      checked={o?.off ?? false}
                      onCheckedChange={(v) => setOverride(dow, { off: v })}
                    />
                  </div>
                  <Input
                    type="time" className="w-28"
                    disabled={o?.off}
                    value={o?.open_time?.slice(0,5) ?? ""}
                    onChange={(e) => setOverride(dow, { open_time: e.target.value || null })}
                  />
                  <span className="text-muted-foreground">→</span>
                  <Input
                    type="time" className="w-28"
                    disabled={o?.off}
                    value={o?.close_time?.slice(0,5) ?? ""}
                    onChange={(e) => setOverride(dow, { close_time: e.target.value || null })}
                  />
                  <div className="ml-auto flex items-center gap-2">
                    {o ? (
                      <span className="rounded border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] text-primary">CUSTOM</span>
                    ) : (
                      <span className="text-[10px] text-muted-foreground">uses shop default</span>
                    )}
                    {o && (
                      <Button size="sm" variant="ghost" onClick={() => clearOverride(dow)}>Clear</Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function GlobalRowEditor({ row, onChange, onSave }: { row: GRow; onChange: (r: GRow) => void; onSave: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 last:border-0">
      <div className="w-28 font-medium">{dayName(row.day_of_week)}</div>
      <div className="flex items-center gap-2 text-xs">
        <span className="text-muted-foreground">Closed</span>
        <Switch checked={row.closed} onCheckedChange={(v) => onChange({ ...row, closed: v })} />
      </div>
      <Input
        type="time" className="w-28" disabled={row.closed}
        value={row.open_time?.slice(0,5) ?? ""}
        onChange={(e) => onChange({ ...row, open_time: e.target.value || null })}
      />
      <span className="text-muted-foreground">→</span>
      <Input
        type="time" className="w-28" disabled={row.closed}
        value={row.close_time?.slice(0,5) ?? ""}
        onChange={(e) => onChange({ ...row, close_time: e.target.value || null })}
      />
      <Button size="sm" className="ml-auto bg-primary hover:bg-primary/90" onClick={onSave}>Save</Button>
    </div>
  );
}
