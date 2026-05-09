import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { fmtMoney } from "@/lib/format";
import { toast } from "sonner";
import { Receipt } from "lucide-react";

export const Route = createFileRoute("/_authenticated/checkout")({
  component: CheckoutPage,
});

type Service = { id: string; name: string; price: number };

function CheckoutPage() {
  const { user } = useAuth();
  const [services, setServices] = useState<Service[]>([]);
  const [serviceId, setServiceId] = useState<string>("custom");
  const [label, setLabel] = useState("");
  const [count, setCount] = useState(1);
  const [amount, setAmount] = useState<number>(0);
  const [pay, setPay] = useState<"cash" | "card">("cash");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState<any[]>([]);

  const loadRecent = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("checks").select("*").eq("artist_id", user.id)
      .order("created_at", { ascending: false }).limit(8);
    setRecent(data ?? []);
  };

  useEffect(() => {
    supabase.from("services").select("*").eq("active", true).order("price").then(({ data }) => {
      setServices((data as Service[]) ?? []);
    });
    loadRecent();
  }, [user?.id]);

  const onPickService = (id: string) => {
    setServiceId(id);
    if (id === "custom") return;
    const s = services.find((x) => x.id === id);
    if (s) {
      setLabel(s.name);
      setAmount(Number(s.price));
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (amount <= 0) return toast.error("Amount must be greater than 0");
    if (!label.trim()) return toast.error("Service label required");
    setBusy(true);
    const { error } = await supabase.from("checks").insert({
      artist_id: user.id,
      service_id: serviceId === "custom" ? null : serviceId,
      custom_label: label.trim(),
      customer_count: count,
      amount,
      payment_method: pay,
      notes: notes.trim() || null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`Saved · ${fmtMoney(amount)}`);
    setLabel(""); setAmount(0); setCount(1); setNotes(""); setServiceId("custom");
    loadRecent();
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Cash register</div>
        <h1 className="text-4xl text-foreground">Checkout</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={submit} className="lg:col-span-2 space-y-4 rounded border border-border bg-card p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Service</Label>
              <Select value={serviceId} onValueChange={onPickService}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="custom">Custom…</SelectItem>
                  {services.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name} — {fmtMoney(Number(s.price))}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Label</Label>
              <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Sleeve tattoo" required />
            </div>
            <div>
              <Label>Customers</Label>
              <Input type="number" min={1} value={count} onChange={(e) => setCount(parseInt(e.target.value || "1"))} />
            </div>
            <div>
              <Label>Amount ($)</Label>
              <Input type="number" min={0} step={1} value={amount} onChange={(e) => setAmount(parseFloat(e.target.value || "0"))} required />
            </div>
            <div className="sm:col-span-2">
              <Label>Payment</Label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(["cash", "card"] as const).map((p) => (
                  <button
                    type="button" key={p}
                    onClick={() => setPay(p)}
                    className={`rounded border px-4 py-3 text-sm font-semibold uppercase tracking-widest transition ${
                      pay === p ? "border-primary bg-primary/15 text-primary shadow-glow" : "border-border bg-secondary text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <Label>Notes</Label>
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-border pt-4">
            <div>
              <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Total</div>
              <div className="font-mono text-3xl text-primary text-glow">{fmtMoney(amount)}</div>
            </div>
            <Button disabled={busy} className="bg-primary px-8 hover:bg-primary/90 shadow-glow">
              <Receipt className="mr-2 h-4 w-4" /> Save Check
            </Button>
          </div>
        </form>

        <div className="rounded border border-border bg-card p-5">
          <h3 className="mb-3 text-sm uppercase tracking-[0.25em] text-muted-foreground">My recent</h3>
          {recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">No checks yet.</p>
          ) : (
            <ul className="space-y-2">
              {recent.map((c) => (
                <li key={c.id} className="rounded border border-border bg-background/40 p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-foreground">{c.custom_label}</span>
                    <span className="font-mono text-primary">{fmtMoney(Number(c.amount))}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {new Date(c.created_at).toLocaleString()} · {c.payment_method} · {c.customer_count} cust.
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
