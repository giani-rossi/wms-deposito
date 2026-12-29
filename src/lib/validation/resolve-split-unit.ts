import { z } from "zod";

const unitId = z.string().uuid("Unidad logística inválida");
export const resolveSplitUnitSchema = z.discriminatedUnion("destination", [
  z.object({
    logistic_unit_id: unitId,
    destination: z.literal("storage"),
    position_id: z.string().uuid("Elegí una posición"),
    override: z.boolean().default(false),
    notes: z.string().trim().max(1000).optional(),
    assign_to_client: z.boolean().default(false),
    final_status: z.enum(["partially_occupied", "occupied"]).optional(),
  }),
  z.object({
    logistic_unit_id: unitId,
    destination: z.literal("outbound"),
    outbound_order_id: z.string().uuid("Elegí una orden de retiro"),
  }),
]);

export const RECOVERABLE_OUTBOUND_STATUSES = [
  "pending_validation", "pending_stock_assignment", "picking_assigned",
  "in_preparation", "ready_to_load",
] as const;
