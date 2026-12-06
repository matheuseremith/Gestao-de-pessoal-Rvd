import { describe, expect, it } from "vitest";
import {
  indicators,
  MAX_STAFF,
  MAX_CONSECUTIVE,
  visibleInPrint,
  generateDraft,
  effectiveShift,
  certificateDates,
  scheduleAlerts,
  canPerform,
  printGroups,
  regimeCounts,
  type Entry,
  type Employee,
} from "@/lib/rvd";
const entry = (category: Entry["category"], overrides: Partial<Entry> = {}): Entry => {
  const base: Entry = {
    id: "1",
    date: "2026-12-03",
    employee_id: null,
    category,
    days: 0,
    amount: 0,
    notes: "",
    review: "",
    end_date: null,
    quantity_kg: 0,
    declaration_hours: 0,
    declaration_outcome: "",
    created_at: "2026-12-03",
  };
  return Object.assign(base, overrides);
};
describe("Memória de cálculo RVD", () => {
  it("allows assistants to fill entries", () =>
    expect(canPerform("assistant", "entry")).toBe(true));
  it("requires the manager to review entries", () => {
    expect(canPerform("assistant", "review")).toBe(false);
    expect(canPerform("manager", "review")).toBe(true);
  });
  it("requires the manager to authorize assistants", () =>
    expect(canPerform("assistant", "invite")).toBe(false));
  it("counts absences only with a date", () =>
    expect(indicators([entry("Falta"), entry("Falta", { date: "" })]).absences).toBe(1));
  it("counts certificates separately from declarations", () =>
    expect(indicators([entry("Atestado"), entry("Declaração")]).certificates).toBe(1));
  it("sums days only from certificates", () =>
    expect(
      indicators([entry("Atestado", { days: 3 }), entry("Declaração", { days: 8 })]).days,
    ).toBe(3));
  it("sums extras in reais", () =>
    expect(
      indicators([entry("Extra", { amount: 100 }), entry("Extra", { amount: 50.25 })]).extras,
    ).toBe(150.25));
  it("sums gas separately", () =>
    expect(indicators([entry("Gás", { amount: 200 }), entry("Extra", { amount: 100 })]).gas).toBe(
      200,
    ));
  it("sums the gas weight in kilograms", () =>
    expect(
      indicators([
        entry("Gás", { amount: 200, quantity_kg: 13.5 }),
        entry("Gás", { amount: 100, quantity_kg: 6.5 }),
      ]).gas_kg,
    ).toBe(20));
  it("calculates the certificate end and the following return day", () =>
    expect(certificateDates("2026-12-03", 3)).toEqual({
      end_date: "2026-12-05",
      return_date: "2026-12-06",
    }));
  it("counts blank manager reviews as pending", () =>
    expect(indicators([entry("Falta"), entry("Extra", { review: "Conferido" })]).pending).toBe(1));
  it("counts active 5x2 and 12x36 staff without open vacancies", () => {
    const base: Employee = {
      id: "1",
      name: "Pessoa",
      job: "Atendente",
      sector: "Atendimento",
      regime: "5x2",
      start_time: "06:00",
      end_time: "14:00",
      lunch_time: "12:00",
      rules: [],
      active: true,
      vacancy: false,
    };
    expect(
      regimeCounts([
        base,
        { ...base, id: "2", regime: "5x2" },
        { ...base, id: "3", regime: "12x36" },
        { ...base, id: "4", regime: "12x36", vacancy: true },
        { ...base, id: "5", regime: "5x2", active: false },
      ]),
    ).toEqual({ "5x2": 2, "12x36": 1 });
  });
  it("prints Atendimento on its own page", () =>
    expect(printGroups[0]).toEqual({ name: "Atendimento", sectors: ["Atendimento"] }));
  it("prints Caixa and both leadership sectors together", () =>
    expect(printGroups[1]).toEqual({
      name: "Caixa e Liderança",
      sectors: ["Caixa", "Liderança Manhã", "Liderança Noite"],
    }));
  it("prints Confeitaria under the Padaria heading with Chapa and Cozinha", () =>
    expect(printGroups[2]).toEqual({
      name: "Chapa, Cozinha e Padaria",
      sectors: ["Chapa", "Cozinha", "Confeitaria"],
    }));
  it("prints Estoque, Açougue and Limpeza together without leadership", () =>
    expect(printGroups[3]).toEqual({
      name: "Estoque, Açougue e Limpeza",
      sectors: ["Estoque", "Açougue", "Limpeza"],
    }));
  it("limits staff to 55", () => expect(MAX_STAFF).toBe(55));
  it("limits consecutive work to five days", () => expect(MAX_CONSECUTIVE).toBe(5));
  it("hides Matheus Eremith in print", () =>
    expect(visibleInPrint({ name: "Matheus Eremith" } as Employee)).toBe(false));
  it("marks a justified certificate as AT on the schedule", () =>
    expect(effectiveShift("1", "2026-12-03", "T", [entry("Atestado", { employee_id: "1" })])).toBe(
      "AT",
    ));
  it("shows an absence on its scheduled day", () =>
    expect(effectiveShift("1", "2026-12-03", "T", [entry("Falta", { employee_id: "1" })])).toBe(
      "FA",
    ));
  it("marks the schedule as PD in gray from the resignation request date", () => {
    const resignation = entry("Pedido de demissão", { employee_id: "1", date: "2026-12-03" });
    expect(effectiveShift("1", "2026-12-02", "T", [resignation])).toBe("T");
    expect(effectiveShift("1", "2026-12-03", "T", [resignation])).toBe("PD");
    expect(effectiveShift("1", "2027-01-10", "F", [resignation])).toBe("PD");
  });
  it("shows FA only when the declaration outcome says the employee was absent", () => {
    const declaration = entry("Declaração", {
      employee_id: "1",
      declaration_hours: 2,
      declaration_outcome: "Pegou falta",
    });
    expect(effectiveShift("1", "2026-12-03", "T", [declaration])).toBe("FA");
    expect(
      effectiveShift("1", "2026-12-03", "T", [
        { ...declaration, declaration_outcome: "Veio trabalhar depois" },
      ]),
    ).toBe("T");
  });
  it("covers every day of a maternity leave", () =>
    expect(
      effectiveShift("1", "2026-12-20", "T", [
        entry("Licença-maternidade", { employee_id: "1", end_date: "2027-01-10" }),
      ]),
    ).toBe("LM"));
  it("preserves the schedule after a certificate ends", () =>
    expect(
      effectiveShift("1", "2026-12-07", "F", [
        entry("Atestado", { employee_id: "1", end_date: "2026-12-06" }),
      ]),
    ).toBe("F"));
  it("preserves 12x36 parity across month boundaries", () => {
    const e: Employee = {
      id: "1",
      name: "Renata",
      job: "Caixa",
      sector: "Caixa",
      regime: "12x36",
      start_time: "06:00",
      end_time: "18:00",
      lunch_time: "—",
      rules: Array(30).fill(null),
      active: true,
      vacancy: false,
    };
    e.rules[9] = 1;
    expect(generateDraft([e], "2026-12")["1"]?.[0]).toBe("F");
    expect(generateDraft([e], "2027-01")["1"]?.[0]).toBe("T");
  });
});

describe("Geração de escalas futuras", () => {
  const person = (id: string): Employee => {
    const rules: (string | number | null)[] = Array(30).fill(null);
    rules[11] = 6;
    rules[12] = "S";
    return {
      id,
      name: `Pessoa ${id}`,
      job: "Atendente",
      sector: "Atendimento",
      regime: "5x2",
      start_time: "07:00",
      end_time: "16:24",
      lunch_time: "11:00",
      rules,
      active: true,
      vacancy: false,
    };
  };
  const event = (overrides = {}) => ({
    event_date: "2027-01-22",
    sector: "Atendimento",
    min_workers: 0,
    employee_ids: [] as string[],
    notes: "Evento",
    ...overrides,
  });
  it("never schedules more than five consecutive workdays", () => {
    const days = generateDraft([person("1")], "2027-01")["1"] || [];
    let run = 0;
    let longest = 0;
    for (const day of days) {
      run = day === "T" ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    expect(longest).toBeLessThanOrEqual(5);
  });
  it("does not schedule consecutive days off", () => {
    const days = generateDraft([person("1")], "2027-01")["1"] || [];
    expect(days.some((day, i) => i > 0 && day === "F" && days[i - 1] === "F")).toBe(false);
  });
  it("gives two days off in every complete week", () => {
    const days = generateDraft([person("1")], "2027-01")["1"] || [];
    const weeks = [
      [3, 9],
      [10, 16],
      [17, 23],
      [24, 30],
    ];
    expect(
      weeks.map(([start, end]) =>
        days.slice((start || 1) - 1, end).filter((day) => day === "F").length,
      ),
    ).toEqual([2, 2, 2, 2]);
  });
  it("moves a Friday off so a required person works on 22 January", () => {
    const employee = person("1");
    expect(generateDraft([employee], "2027-01")["1"]?.[21]).toBe("F");
    expect(
      generateDraft([employee], "2027-01", [event({ employee_ids: ["1"] })])["1"]?.[21],
    ).toBe("T");
  });
  it("adjusts days off to meet the event sector minimum", () => {
    const staff = [person("1"), person("2"), person("3")];
    const days = generateDraft(staff, "2027-01", [event({ min_workers: 3 })]);
    expect(staff.filter((employee) => days[employee.id]?.[21] === "T")).toHaveLength(3);
  });
  it("does not count a resignation request toward event coverage", () => {
    const staff = [person("1"), person("2")];
    const resignation = entry("Pedido de demissão", {
      employee_id: "1",
      date: "2027-01-22",
    });
    const days = generateDraft(staff, "2027-01", [event({ min_workers: 1 })], [resignation]);
    expect(days["2"]?.[21]).toBe("T");
    const alerts = scheduleAlerts(
      staff,
      { id: "s", month: "2027-01", status: "Rascunho", cells: days },
      [
        {
          ...event({ min_workers: 1 }),
          id: "e",
          schedule_id: "s",
          created_at: "2027-01-01",
        },
      ],
      [resignation],
    );
    expect(alerts.some((alert) => alert.includes("o evento exige 1"))).toBe(false);
  });
});
