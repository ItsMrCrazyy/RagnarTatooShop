import { supabase } from "@/integrations/supabase/client";

export async function getOpenShift(uid: string) {
  const { data } = await supabase
    .from("shifts")
    .select("*")
    .eq("user_id", uid)
    .is("clock_out", null)
    .order("clock_in", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export async function clockIn(uid: string) {
  const { error } = await supabase.from("shifts").insert({ user_id: uid });
  if (error) throw error;
}

export async function clockOut(shiftId: string) {
  const { error } = await supabase
    .from("shifts")
    .update({ clock_out: new Date().toISOString() })
    .eq("id", shiftId);
  if (error) throw error;
}

export function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
export function startOfWeek(d = new Date()) {
  const x = startOfDay(d);
  const dow = x.getDay(); // 0..6 Sun..Sat
  x.setDate(x.getDate() - dow);
  return x;
}
export function startOfMonth(d = new Date()) {
  const x = startOfDay(d);
  x.setDate(1);
  return x;
}
