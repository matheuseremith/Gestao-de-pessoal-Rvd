import type { ScheduleEvent } from "./rvd-generation";
export { generateDraft } from "./rvd-generation";
export type { ScheduleEvent, ScheduleEventInput } from "./rvd-generation";

export const categories = [
  "Falta",
  "Atestado",
  "Declaração",
  "Extra",
  "Gás",
  "Pedido de demissão",
  "Desligamento",
  "Possível desligamento",
  "Licença-maternidade",
  "Afastamento INSS",
] as const;
export type Category = (typeof categories)[number];
export const declarationOutcomes = [
  "Veio trabalhar depois",
  "Pegou falta",
  "Abono somente das horas",
] as const;
export type DeclarationOutcome = (typeof declarationOutcomes)[number];
export type Employee = {
  id: string;
  name: string;
  job: string;
  sector: string;
  regime: string;
  start_time: string;
  end_time: string;
  lunch_time: string;
  rules: (string | number | null)[];
  active: boolean;
  vacancy: boolean;
};
export type Entry = {
  id: string;
  date: string;
  employee_id: string | null;
  category: Category;
  days: number;
  amount: number;
  notes: string;
  review: string;
  end_date: string | null;
  quantity_kg: number;
  declaration_hours: number;
  declaration_outcome: "" | DeclarationOutcome;
  created_at: string;
};
export type Schedule = {
  id: string;
  month: string;
  status: string;
  cells: Record<string, string[]>;
};
export const money = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const monthLabel = (month: string) =>
  new Date(`${month}-02T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
export const dateLabel = (date: string) => date.split("-").reverse().join("/");
export const quantityLabel = (value: number) =>
  value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export function certificateDates(date: string, days: number) {
  const start = Date.parse(`${date}T12:00:00Z`);
  const duration = Math.max(1, Math.trunc(days) || 1);
  const end = new Date(start + (duration - 1) * 864e5).toISOString().slice(0, 10);
  const returnDate = new Date(start + duration * 864e5).toISOString().slice(0, 10);
  return { end_date: end, return_date: returnDate };
}
export function indicators(entries: Entry[]) {
  const valid = entries.filter((e) => e.date);
  const at = valid.filter((e) => e.category === "Atestado");
  return {
    absences: valid.filter((e) => e.category === "Falta").length,
    certificates: at.length,
    declarations: valid.filter((e) => e.category === "Declaração").length,
    days: at.reduce((t, e) => t + e.days, 0),
    extras: valid.filter((e) => e.category === "Extra").reduce((t, e) => t + e.amount, 0),
    gas: valid.filter((e) => e.category === "Gás").reduce((t, e) => t + e.amount, 0),
    gas_kg: valid.filter((e) => e.category === "Gás").reduce((t, e) => t + e.quantity_kg, 0),
    pending: valid.filter((e) => !e.review).length,
    departures: valid.filter((e) => e.category === "Desligamento").length,
  };
}
export const MAX_STAFF = 55;
export const MAX_CONSECUTIVE = 5;
export function canPerform(role: "manager" | "assistant", action: string) {
  return role === "manager" || ["entry", "shift", "generate", "add_events"].includes(action);
}
export const printGroups: { name: string; sectors: string[] }[] = [
  { name: "Atendimento", sectors: ["Atendimento"] },
  {
    name: "Caixa e Liderança",
    sectors: ["Caixa", "Liderança Manhã", "Liderança Noite"],
  },
  {
    name: "Chapa, Cozinha e Padaria",
    sectors: ["Chapa", "Cozinha", "Confeitaria"],
  },
  { name: "Estoque, Açougue e Limpeza", sectors: ["Estoque", "Açougue", "Limpeza"] },
];
export function regimeCounts(employees: Employee[]) {
  const active = employees.filter((e) => e.active && !e.vacancy);
  return {
    "5x2": active.filter((e) => e.regime === "5x2").length,
    "12x36": active.filter((e) => e.regime === "12x36").length,
  };
}
const NAME_PARTICLES = new Set(["de", "da", "do", "das", "dos", "e", "del", "di"]);
/** Nome + último sobrenome (ex.: "Ana Caroline Serejo Mendes" -> "Ana Mendes"). */
export function shortName(full: string) {
  const parts = full.trim().split(/\s+/);
  if (parts.length <= 2) return full.trim();
  let last = parts.length - 1;
  while (last > 1 && NAME_PARTICLES.has((parts[last] || "").toLowerCase())) last--;
  return `${parts[0]} ${parts[last]}`;
}
export function visibleInPrint(employee: Employee) {
  const n = employee.name.trim().toLowerCase();
  return !(n === "matheus" || n.startsWith("matheus eremith"));
}
export function effectiveShift(employeeId: string, iso: string, planned: string, entries: Entry[]) {
  const resignation = entries.find(
    (e) => e.employee_id === employeeId && e.category === "Pedido de demissão" && e.date <= iso,
  );
  if (resignation) return "PD";
  const codes: Partial<Record<Category, string>> = {
    Falta: "FA",
    Atestado: "AT",
    "Licença-maternidade": "LM",
    "Afastamento INSS": "IN",
    Desligamento: "–",
  };
  const occurrence = entries.find(
    (e) =>
      e.employee_id === employeeId &&
      e.date <= iso &&
      (codes[e.category] !== undefined ||
        (e.category === "Declaração" && e.declaration_outcome === "Pegou falta")) &&
      (e.category === "Desligamento" || (e.end_date || e.date) >= iso),
  );
  if (!occurrence) return planned;
  if (occurrence.category === "Declaração") return "FA";
  return codes[occurrence.category] || planned;
}
export function scheduleAlerts(
  employees: Employee[],
  schedule: Schedule | undefined,
  events: ScheduleEvent[] = [],
  entries: Entry[] = [],
) {
  const alerts: string[] = [];
  if (employees.filter((e) => e.active && !e.vacancy).length > MAX_STAFF)
    alerts.push("Quadro acima do limite de 55 pessoas.");
  if (!schedule) return alerts;
  const newRules = schedule.month > "2026-12";
  const maxConsecutive = newRules ? MAX_CONSECUTIVE : 6;
  for (const e of employees.filter((employee) => employee.active && !employee.vacancy)) {
    let consecutive = 0;
    const days = schedule.cells[e.id] || [];
    for (let i = 0; i < days.length; i++) {
      consecutive = days[i] === "T" ? consecutive + 1 : 0;
      if (consecutive === maxConsecutive + 1)
        alerts.push(
          `${shortName(e.name)}: mais de ${maxConsecutive} dias seguidos de trabalho (dia ${i + 1}).`,
        );
    }
    if (newRules && e.regime === "5x2") {
      const consecutiveOff = days.flatMap((value, i) =>
        i > 0 && value === "F" && days[i - 1] === "F" ? [i + 1] : [],
      );
      if (consecutiveOff.length)
        alerts.push(`${shortName(e.name)}: folgas consecutivas terminam nos dias ${consecutiveOff.join(", ")}.`);
      const [year, month] = schedule.month.split("-").map(Number);
      const first = new Date(Date.UTC(year || 2027, (month || 1) - 1, 1));
      const firstSunday = first.getUTCDay();
      for (let start = 1 - firstSunday; start + 6 <= days.length; start += 7) {
        if (start < 1) continue;
        const off = days.slice(start - 1, start + 6).filter((value) => value === "F").length;
        if (off !== 2)
          alerts.push(`${shortName(e.name)}: a semana de ${start} a ${start + 6} tem ${off} folgas; esperado 2.`);
      }
    }
  }
  const pairs = [
    ["Eny", "Bárbara"],
    ["Islândia", "Auricélia"],
    ["Islândia", "Cícero"],
    ["Divina", "Célia"],
    ["Arnerildo", "Kevyn"],
    ["Heiter", "Allana"],
    ["Débora", "Islândia"],
    ["Auricélia", "Raydelis"],
  ];
  for (const [a, b] of pairs) {
    const ea = employees.find((e) => a && e.name.startsWith(a));
    const eb = employees.find((e) => b && e.name.startsWith(b));
    if (!ea || !eb) continue;
    const da = schedule.cells[ea.id] || [],
      db = schedule.cells[eb.id] || [];
    const conflicts = da.flatMap((v, i) => (v === "F" && db[i] === "F" ? [i + 1] : []));
    if (conflicts.length)
      alerts.push(`${shortName(ea.name)} e ${shortName(eb.name)}: folgas coincidem nos dias ${conflicts.join(", ")}.`);
  }
  for (const event of events.filter((item) => item.schedule_id === schedule.id)) {
    const day = Number(event.event_date.slice(8, 10));
    const index = day - 1;
    for (const id of event.employee_ids) {
      const employee = employees.find((e) => e.id === id);
      const planned = schedule.cells[id]?.[index] || "–";
      if (employee && effectiveShift(id, event.event_date, planned, entries) !== "T")
        alerts.push(`${shortName(employee.name)}: deveria trabalhar no evento do dia ${dateLabel(event.event_date)}.`);
    }
    const staffed = employees.filter(
      (e) =>
        e.active &&
        !e.vacancy &&
        e.sector === event.sector &&
        effectiveShift(e.id, event.event_date, schedule.cells[e.id]?.[index] || "–", entries) === "T",
    ).length;
    if (staffed < event.min_workers)
      alerts.push(
        `${event.sector}: dia ${dateLabel(event.event_date)} tem ${staffed} pessoas; o evento exige ${event.min_workers}.`,
      );
  }
  if (schedule.status === "Rascunho")
    alerts.unshift("Rascunho mensal: revisar cobertura, feriados e rodízio antes de imprimir.");
  return alerts;
}
