import { describe, expect, it } from "vitest";
import { resolveSplitUnitSchema } from "../resolve-split-unit";
import { splitLogisticUnitSchema } from "../logistic-unit-split";

const unit = "30000001-0000-0000-0000-000000000001";
const target = "30000001-0000-0000-0000-000000000002";
const content = "30000001-0000-0000-0000-000000000003";

describe("Resolver una fracción existente", () => {
  it("exige una orden de retiro concreta", () => {
    expect(resolveSplitUnitSchema.safeParse({ logistic_unit_id: unit, destination: "outbound" }).success).toBe(false);
    expect(resolveSplitUnitSchema.safeParse({ logistic_unit_id: unit, destination: "outbound", outbound_order_id: target }).success).toBe(true);
  });
  it("exige posición final para ubicar", () => {
    expect(resolveSplitUnitSchema.safeParse({ logistic_unit_id: unit, destination: "storage" }).success).toBe(false);
    expect(resolveSplitUnitSchema.safeParse({ logistic_unit_id: unit, destination: "storage", position_id: target }).success).toBe(true);
  });
  it("no admite destinos ambiguos ni implícitos", () => {
    for (const destination of ["", "relocate", "rack"]) {
      expect(resolveSplitUnitSchema.safeParse({ logistic_unit_id: unit, destination }).success).toBe(false);
    }
  });
  it("fraccionar exige destino explícito y una línea única por contenido", () => {
    const data = { logistic_unit_id: unit, lines: [{ content_id: content, quantity: 100 }] };
    expect(splitLogisticUnitSchema.safeParse(data).success).toBe(false);
    expect(splitLogisticUnitSchema.safeParse({ ...data, destination: "relocate", lines: [...data.lines, ...data.lines] }).success).toBe(false);
    expect(splitLogisticUnitSchema.safeParse({ ...data, destination: "relocate", lines: [{ content_id: content, quantity: Infinity }] }).success).toBe(false);
  });
});
