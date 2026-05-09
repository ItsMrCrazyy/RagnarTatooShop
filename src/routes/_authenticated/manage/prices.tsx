import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ManagerGate } from "@/components/app/ManagerGate";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { fmtMoney } from "@/lib/format";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/manage/prices")({
  component: () => <ManagerGate><PricesPage /></ManagerGate>,
});

type Service = { id: string; name: string; price: number; active: boolean };

function PricesPage() {
  const [list, setList] = useState<Service[]>([]);
  const [name, setName] = useState("");
  const [price, setPrice] = useState<number>(0);

  const load = async () => {
    const { data } = await supabase.from("services").select("*").order("price");
    setList((data as Service[]) ?? []);
  };
  useEffect(() => { load(); }, []);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || price <= 0) return toast.error("Name and price required");
    const { error } = await supabase.from("services").insert({ name: name.trim(), price });
    if (error) return toast.error(error.message);
    setName(""); setPrice(0);
    toast.success("Service added");
    load();
  };

  const update = async (id: string, patch: Partial<Service>) => {
    const { error } = await supabase.from("services").update(patch).eq("id", id);
    if (error) return toast.error(error.message);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete service?")) return;
    const { error } = await supabase.from("services").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Management</div>
        <h1 className="text-4xl text-foreground">Tattoo Prices</h1>
      </div>

      <form onSubmit={add} className="flex flex-wrap items-end gap-3 rounded border border-border bg-card p-4">
        <div className="flex-1 min-w-[200px]">
          <Label>Service name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Half Sleeve" />
        </div>
        <div className="w-32">
          <Label>Price ($)</Label>
          <Input type="number" min={0} step={1} value={price} onChange={(e) => setPrice(parseFloat(e.target.value || "0"))} />
        </div>
        <Button type="submit" className="bg-primary hover:bg-primary/90 shadow-glow">
          <Plus className="mr-1 h-4 w-4" /> Add
        </Button>
      </form>

      <div className="overflow-hidden rounded border border-border">
        <table className="w-full text-sm">
          <thead className="bg-secondary text-xs uppercase tracking-widest text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left">Service</th>
              <th className="px-4 py-3 text-right">Price</th>
              <th className="px-4 py-3 text-center">Active</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id} className="border-t border-border">
                <td className="px-4 py-2">
                  <Input
                    defaultValue={s.name}
                    onBlur={(e) => e.target.value !== s.name && update(s.id, { name: e.target.value })}
                    className="h-8"
                  />
                </td>
                <td className="px-4 py-2 text-right">
                  <Input
                    type="number" defaultValue={Number(s.price)}
                    onBlur={(e) => Number(e.target.value) !== Number(s.price) && update(s.id, { price: parseFloat(e.target.value) })}
                    className="h-8 w-28 ml-auto text-right font-mono"
                  />
                  <div className="mt-1 text-[10px] text-muted-foreground">{fmtMoney(Number(s.price))}</div>
                </td>
                <td className="px-4 py-2 text-center">
                  <Switch checked={s.active} onCheckedChange={(v) => update(s.id, { active: v })} />
                </td>
                <td className="px-4 py-2 text-right">
                  <Button size="sm" variant="ghost" onClick={() => remove(s.id)} className="text-destructive hover:bg-destructive/10">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">No services. Add your first above.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
