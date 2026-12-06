import { describe, expect, it } from "vitest";
import { mealTotals, saleTotals, MEAL_VALUE, type Meal, type Sale } from "@/lib/rvd-extra";
import { shortName } from "@/lib/rvd";

const meal = (business: Meal["business"], quantity: number, date = "2026-11-01"): Meal => ({
  id: `${business}-${date}`,
  date,
  business,
  quantity,
  unit_value: MEAL_VALUE,
});

describe("refeição interna", () => {
  it("reproduz o relatório de novembro do PDF (R$ 39.812,80)", () => {
    const t = mealTotals([
      meal("Posto", 829),
      meal("Restaurante", 829),
      meal("Conveniência", 136),
      meal("Condomínio", 257),
      meal("PGE", 333),
    ]);
    expect(t.quantity).toBe(2384);
    expect(Math.round(t.value * 100) / 100).toBe(39812.8);
    expect(t.rows.find((r) => r.business === "Posto")?.value).toBeCloseTo(13844.3, 2);
    expect(t.rows.find((r) => r.business === "Bordados")?.value).toBe(0);
    expect(t.rows).toHaveLength(8);
  });
  it("soma lançamentos diários do mesmo negócio", () => {
    const t = mealTotals([meal("Posto", 10, "2026-11-01"), meal("Posto", 5, "2026-11-02")]);
    expect(t.rows[0]?.quantity).toBe(15);
  });
});

describe("conveniência", () => {
  it("agrupa itens ignorando maiúsculas", () => {
    const s = (item: string, quantity: number, amount: number): Sale => ({
      id: item + amount,
      date: "2026-12-01",
      item,
      quantity,
      amount,
      notes: "",
      created_by: "u",
    });
    const t = saleTotals([s("Água", 2, 6), s("água ", 1, 3), s("Café", 1, 5)]);
    expect(t.amount).toBe(14);
    expect(t.items[0]).toMatchObject({ quantity: 3, amount: 9 });
  });
});

describe("nome na escala", () => {
  it("usa nome e último sobrenome", () => {
    expect(shortName("Ana Caroline Serejo Mendes")).toBe("Ana Mendes");
    expect(shortName("Raimunda Francisca Morais R de Sousa")).toBe("Raimunda Sousa");
    expect(shortName("Eliane Guilherme")).toBe("Eliane Guilherme");
    expect(shortName("Carol")).toBe("Carol");
  });
});
