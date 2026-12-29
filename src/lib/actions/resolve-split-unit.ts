"use server";

import { revalidatePath } from "next/cache";
import { requireProfile, isStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { resolveSplitUnitSchema } from "@/lib/validation/resolve-split-unit";

export async function resolveSplitUnitAction(input: unknown): Promise<{ ok: boolean; error?: string }> {
  const profile = await requireProfile();
  if (!isStaff(profile.role)) return { ok: false, error: "No tenés permisos." };
  const parsed = resolveSplitUnitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
  const value = parsed.data;
  const storage = value.destination === "storage";
  const supabase = createClient();
  const { data, error } = await supabase.rpc("resolve_ready_split_unit", {
    p_unit_id: value.logistic_unit_id,
    p_target_position_id: storage ? value.position_id : null,
    p_order_id: storage ? null : value.outbound_order_id,
    p_override: storage ? value.override : false,
    p_notes: storage ? value.notes ?? null : null,
    p_assign_to_client: storage ? value.assign_to_client : false,
    p_final_status: storage ? value.final_status ?? null : null,
  });
  if (error) return { ok: false, error: error.message };

  const result = data as { inbound_order_id?: string; from_position_id?: string; to_position_id?: string; order_id?: string } | null;
  for (const path of ["/posiciones", "/mapa", "/movimientos", "/ordenes-retiro",
    "/servicios-facturables", "/productos", "/cliente/stock"]) revalidatePath(path);
  if (result?.from_position_id) revalidatePath(`/posiciones/${result.from_position_id}`);
  if (result?.to_position_id) revalidatePath(`/posiciones/${result.to_position_id}`);
  if (result?.inbound_order_id) revalidatePath(`/ordenes-ingreso/${result.inbound_order_id}`);
  if (result?.order_id) revalidatePath(`/ordenes-retiro/${result.order_id}`);
  return { ok: true };
}
