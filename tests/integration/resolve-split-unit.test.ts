import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { integrationEnabled } from "./env";
import { createServiceClient, ensureStaffAuthClient, type AuthClient, type ServiceClient } from "./helpers/supabase-client";
import {
  createLocatedUnit, createOutboundOrder, deleteLogisticUnit, deleteOutboundOrder,
  ensureFloorStoragePosition, getPositionId, sumUnitQuantity, addUnitToOutboundOrder
} from "./helpers/fixtures";

describe.skipIf(!integrationEnabled)("Recuperación de fracciones (0019)", () => {
  let admin: ServiceClient;
  let auth: AuthClient;
  let staffId: string;
  const units: string[] = [];
  const orders: string[] = [];
  beforeAll(async () => {
    admin = createServiceClient();
    const staff = await ensureStaffAuthClient();
    auth = staff.client;
    staffId = staff.userId;
  });
  afterEach(async () => {
    while (orders.length) await deleteOutboundOrder(admin, orders.pop()!);
    while (units.length) {
      const id = units.pop()!;
      const { data: moves } = await admin.from("movements").select("billable_service_id").eq("logistic_unit_id", id);
      await deleteLogisticUnit(admin, id);
      for (const m of moves ?? []) if (m.billable_service_id) await admin.from("billable_services").delete().eq("id", m.billable_service_id);
    }
  });
  async function split(rackCode?: string) {
    const fixture = await createLocatedUnit(admin, { quantity: 200, rackCode });
    units.push(fixture.unitId);
    const result = await auth.rpc("split_logistic_unit", {
      p_parent_unit_id: fixture.unitId, p_user_id: staffId,
      p_destination: "relocate", p_lines: [{ content_id: fixture.contentId, quantity: 100 }],
    });
    expect(result.error).toBeNull();
    const childId = (result.data as { child_id: string }).child_id;
    units.push(childId);
    return { ...fixture, childId };
  }
  it("recupera 100 sin duplicar, prepara una sola vez y factura solo en la salida", async () => {
    const { unitId, childId } = await split();
    const orderId = await createOutboundOrder(admin, staffId);
    orders.push(orderId);
    const args = { p_unit_id: childId, p_order_id: orderId };
    expect((await auth.rpc("resolve_ready_split_unit", args)).error).toBeNull();
    expect((await auth.rpc("resolve_ready_split_unit", args)).error).toBeTruthy();
    expect(await sumUnitQuantity(admin, unitId)).toBe(100);
    expect(await sumUnitQuantity(admin, childId)).toBe(100);
    const { data: unit } = await admin.from("logistic_units").select("status,current_position_id").eq("id", childId).single();
    expect(unit?.status).toBe("in_floor_outbound");
    expect(unit?.current_position_id).toBe(await getPositionId(admin, "FLOOR-OUTBOUND-01"));
    const { data: lines } = await admin.from("outbound_order_logistic_units").select("line_status").eq("logistic_unit_id", childId);
    expect(lines).toEqual([{ line_status: "prepared" }]);
    const { count: before } = await admin.from("billable_services").select("id", { count: "exact", head: true }).eq("outbound_order_id", orderId);
    expect(before).toBe(0);
    expect((await auth.rpc("confirm_outbound_load", { p_order_id: orderId, p_user_id: staffId })).error).toBeNull();
    expect((await auth.rpc("confirm_outbound_load", { p_order_id: orderId, p_user_id: staffId })).error).toBeNull();
    expect(await sumUnitQuantity(admin, unitId)).toBe(100);
    expect(await sumUnitQuantity(admin, childId)).toBe(0);
    const { count: after } = await admin.from("billable_services").select("id", { count: "exact", head: true }).eq("outbound_order_id", orderId).eq("service_type", "truck_loading");
    expect(after).toBe(1);
  });
  it("rechaza otra empresa y orden cerrada sin mover ni facturar", async () => {
    const { unitId, childId } = await split();
    const wrongOrder = await createOutboundOrder(admin, staffId);
    const closedOrder = await createOutboundOrder(admin, staffId);
    orders.push(wrongOrder, closedOrder);
    expect((await admin.from("outbound_orders").update({ client_id: "c0000002-0000-0000-0000-000000000002" }).eq("id", wrongOrder)).error).toBeNull();
    expect((await admin.from("outbound_orders").update({ status: "closed" }).eq("id", closedOrder)).error).toBeNull();
    for (const orderId of [wrongOrder, closedOrder]) {
      expect((await auth.rpc("resolve_ready_split_unit", { p_unit_id: childId, p_order_id: orderId })).error).toBeTruthy();
    }
    const { data: unit } = await admin.from("logistic_units").select("status,current_position_id").eq("id", childId).single();
    expect(unit?.status).toBe("ready_to_locate");
    expect(unit?.current_position_id).toBe(await getPositionId(admin, "FLOOR-INBOUND-01"));
    expect(await sumUnitQuantity(admin, unitId) + await sumUnitQuantity(admin, childId)).toBe(200);
  });
  it("dos preparaciones simultáneas solo asignan una vez", async () => {
    const { childId } = await split();
    const orderId = await createOutboundOrder(admin, staffId);
    orders.push(orderId);
    const attempts = await Promise.all([1, 2].map(() => auth.rpc("resolve_ready_split_unit", { p_unit_id: childId, p_order_id: orderId })));
    expect(attempts.filter(x => !x.error)).toHaveLength(1);
    const { count } = await admin.from("outbound_order_logistic_units").select("id", { count: "exact", head: true }).eq("logistic_unit_id", childId);
    expect(count).toBe(1);
  });
  it("ubica desde piso ingreso en piso guardado y sincroniza contenido", async () => {
    const target = await ensureFloorStoragePosition(admin, "FLOOR-STORAGE-01");
    const { unitId, childId } = await split();
    const args = { p_unit_id: childId, p_target_position_id: target };
    expect((await auth.rpc("resolve_ready_split_unit", args)).error).toBeNull();
    expect((await auth.rpc("resolve_ready_split_unit", args)).error).toBeTruthy();
    const { data: unit } = await admin.from("logistic_units").select("status,current_position_id").eq("id", childId).single();
    expect(unit).toMatchObject({ status: "located", current_position_id: target });
    expect(await sumUnitQuantity(admin, unitId) + await sumUnitQuantity(admin, childId)).toBe(200);
    const { data: contents } = await admin.from("logistic_unit_contents").select("status,quantity").eq("logistic_unit_id", childId);
    expect(contents).toMatchObject([{ status: "available", quantity: 100 }]);
    const { data: movements } = await admin.from("movements").select("received_unit_id,billable_service_id").eq("logistic_unit_id", childId).eq("movement_type", "location_assignment");
    expect(movements).toHaveLength(1);
    expect(movements?.[0]?.received_unit_id).toBeNull();
    expect(movements?.[0]?.billable_service_id).toBeTruthy();
  });
  it("admite fraccionar desde piso guardado y bloquea una UL comprometida", async () => {
    await ensureFloorStoragePosition(admin, "FLOOR-STORAGE-01");
    const { unitId, contentId, childId } = await split("FLOOR-STORAGE-01");
    const orderId = await createOutboundOrder(admin, staffId);
    orders.push(orderId);
    await addUnitToOutboundOrder(admin, orderId, unitId, "pending");
    expect((await auth.rpc("split_logistic_unit", {
      p_parent_unit_id: unitId, p_user_id: staffId, p_destination: "outbound",
      p_lines: [{ content_id: contentId, quantity: 1 }],
    })).error).toBeTruthy();
    expect(await sumUnitQuantity(admin, unitId) + await sumUnitQuantity(admin, childId)).toBe(200);
  });
});
