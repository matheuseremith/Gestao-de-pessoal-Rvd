import { describe, expect, it } from "vitest";
import { mutationSchema } from "@/lib/rvd.functions";

const base = {
  kind: "entry",
  date: "2026-12-03",
  employee_id: "00000000-0000-4000-8000-000000000001",
  category: "Falta",
  days: 0,
  amount: 0,
  notes: "",
  end_date: null,
  quantity_kg: 0,
  declaration_hours: 0,
  declaration_outcome: "",
} as const;

describe("Campos obrigatórios dos lançamentos", () => {
  it("requires a gas weight above zero kilograms", () => {
    const result = mutationSchema.safeParse({
      ...base,
      category: "Gás",
      employee_id: null,
      amount: 150,
      quantity_kg: 0,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Informe a quantidade de gás em kg");
    expect(mutationSchema.safeParse({ ...base, category: "Gás", employee_id: null, amount: 150, quantity_kg: 13 }).success).toBe(true);
  });

  it("requires declaration hours", () => {
    const result = mutationSchema.safeParse({
      ...base,
      category: "Declaração",
      declaration_hours: 0,
      declaration_outcome: "Abono somente das horas",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Informe a quantidade de horas da declaração");
  });

  it("requires the declaration outcome", () => {
    const result = mutationSchema.safeParse({
      ...base,
      category: "Declaração",
      declaration_hours: 2,
      declaration_outcome: "",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Informe o que aconteceu com o colaborador");
  });
});
