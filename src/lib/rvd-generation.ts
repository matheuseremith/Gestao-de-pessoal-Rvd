import type { Employee, Entry } from "./rvd";

export type ScheduleEventInput = {
  event_date: string;
  sector: string;
  min_workers: number;
  employee_ids: string[];
  notes: string;
};
export type ScheduleEvent = ScheduleEventInput & {
  id: string;
  schedule_id: string;
  created_at: string;
};

const DAY = 864e5;
const WEEK = 7 * DAY;
const BASE_SUNDAY = Date.UTC(2026, 9, 4);
const dateFor = (year: number, month: number, day: number) =>
  new Date(Date.UTC(year, month - 1, day));
const weekday = (date: Date) => date.getUTCDay() + 1;
const sundayOffset = (date: Date) => date.getUTCDay();

function unavailable(employee: Employee, date: Date) {
  const iso = date.toISOString().slice(0, 10);
  const r = employee.rules;
  const admission = typeof r[23] === "string" ? r[23] : null;
  const departure = typeof r[17] === "string" ? r[17] : null;
  if ((admission && iso < admission) || (departure && iso > departure)) return "–";
  if (typeof r[24] === "string" && typeof r[25] === "string" && iso >= r[24] && iso <= r[25])
    return "FÉR";
  return null;
}

function validFiveTwo(days: string[], end = days.length) {
  let workRun = 0;
  for (let i = 0; i < Math.min(end, days.length); i++) {
    workRun = days[i] === "T" ? workRun + 1 : 0;
    if (workRun > 5) return false;
    if (i > 0 && days[i] === "F" && days[i - 1] === "F") return false;
  }
  return true;
}

function preferredOffsets(employee: Employee) {
  const fixed = Number(employee.rules[11]) || 2;
  const alternate = Number(employee.rules[16]) || (fixed === 7 ? 3 : 7);
  const offset = (day: number) => day - 1;
  return [offset(fixed), offset(alternate)] as [number, number];
}

function offCandidates(employee: Employee, offSunday: boolean) {
  const [first, second] = preferredOffsets(employee);
  const candidates: number[][] = [];
  if (offSunday) {
    for (const other of [2, 3, 4, 5]) candidates.push([0, other]);
  } else {
    for (let a = 1; a < 6; a++)
      for (let b = a + 1; b <= 6; b++) if (b - a > 1) candidates.push([a, b]);
  }
  return candidates.sort(
    (a, b) =>
      (a.includes(first) ? 0 : 4) +
      (a.includes(second) ? 0 : 2) -
      ((b.includes(first) ? 0 : 4) + (b.includes(second) ? 0 : 2)),
  );
}

function fiveTwoDays(
  employee: Employee,
  year: number,
  month: number,
  count: number,
  forcedWork: Set<number>,
) {
  const days: string[] = Array.from({ length: count }, (_, i) => {
    const date = dateFor(year, month, i + 1);
    return unavailable(employee, date) || "T";
  });
  const firstSunday = sundayOffset(dateFor(year, month, 1));
  for (let start = 1 - firstSunday; start <= count; start += 7) {
    const sunday = dateFor(year, month, start);
    const week = Math.floor((sunday.getTime() - BASE_SUNDAY) / WEEK);
    const cycle = Number(employee.rules[8]) || 3;
    const offSunday =
      employee.rules[12] === "S" || (week + Number(employee.rules[9] || 0)) % cycle === 0;
    let chosen: string[] | null = null;
    let fallback: string[] | null = null;
    for (const offsets of offCandidates(employee, offSunday)) {
      const candidate = [...days];
      let possible = true;
      for (const offset of offsets) {
        const day = start + offset;
        if (day < 1 || day > count) continue;
        if (forcedWork.has(day) || candidate[day - 1] !== "T") {
          possible = false;
          break;
        }
        candidate[day - 1] = "F";
      }
      if (!possible) continue;
      fallback ||= candidate;
      if (validFiveTwo(candidate, Math.min(count, start + 6))) {
        chosen = candidate;
        break;
      }
    }
    days.splice(0, count, ...(chosen || fallback || days));
  }
  for (const day of forcedWork)
    if (day >= 1 && day <= count && days[day - 1] !== "–" && days[day - 1] !== "FÉR")
      days[day - 1] = "T";
  return days;
}

function regularDays(employee: Employee, year: number, month: number, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const date = dateFor(year, month, i + 1);
    const blocked = unavailable(employee, date);
    if (blocked) return blocked;
    if (employee.regime === "12x36")
      return (Math.round((date.getTime() - Date.UTC(2026, 11, 1)) / DAY) +
        Number(employee.rules[9] || 0)) %
        2 ===
        0
        ? "T"
        : "F";
    const dayOfWeek = weekday(date);
    const week = Math.floor((date.getTime() - BASE_SUNDAY) / WEEK);
    if (employee.rules[12] === "W") return dayOfWeek === 1 || dayOfWeek === 7 ? "F" : "T";
    const cycle = Number(employee.rules[8]) || 3;
    const offSunday =
      employee.rules[12] === "S" || (week + Number(employee.rules[9] || 0)) % cycle === 0;
    if (dayOfWeek === 1) return offSunday ? "F" : "T";
    const fixed = Number(employee.rules[11]) || 2;
    if (dayOfWeek === fixed) return "F";
    return "T";
  });
}

function replacementScore(employee: Employee, date: Date) {
  const fixed = Number(employee.rules[11]) || 2;
  const alternate = Number(employee.rules[16]) || (fixed === 7 ? 3 : 7);
  const day = weekday(date);
  return day === fixed ? 0 : day === alternate ? 1 : 2;
}

function hasResignation(employeeId: string, iso: string, entries: Entry[]) {
  return entries.some(
    (entry) =>
      entry.employee_id === employeeId &&
      entry.category === "Pedido de demissão" &&
      entry.date <= iso,
  );
}

export function generateDraft(
  employees: Employee[],
  month: string,
  events: ScheduleEventInput[] = [],
  entries: Entry[] = [],
): Record<string, string[]> {
  const [year, mon] = month.split("-").map(Number);
  if (!year || !mon) throw new Error("Mês inválido");
  const count = dateFor(year, mon + 1, 0).getDate();
  const active = employees.filter((e) => e.active);
  const forced = new Map<string, Set<number>>();
  for (const event of events) {
    const day = Number(event.event_date.slice(8, 10));
    if (event.event_date.slice(0, 7) !== month || day < 1 || day > count) continue;
    for (const id of event.employee_ids) {
      const dates = forced.get(id) || new Set<number>();
      dates.add(day);
      forced.set(id, dates);
    }
  }
  const cells = Object.fromEntries(
    active.map((e) => [
      e.id,
      e.regime === "5x2"
        ? fiveTwoDays(e, year, mon, count, forced.get(e.id) || new Set<number>())
        : regularDays(e, year, mon, count),
    ]),
  );

  for (const event of [...events].sort((a, b) => a.event_date.localeCompare(b.event_date))) {
    if (event.event_date.slice(0, 7) !== month) continue;
    const eventDay = Number(event.event_date.slice(8, 10));
    const eventIndex = eventDay - 1;
    if (eventIndex < 0 || eventIndex >= count) continue;
    const sectorStaff = active
      .filter(
        (e) =>
          !e.vacancy &&
          e.sector === event.sector &&
          !hasResignation(e.id, event.event_date, entries),
      )
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    let working = sectorStaff.filter((e) => cells[e.id]?.[eventIndex] === "T").length;
    while (working < event.min_workers) {
      let best: { employee: Employee; replacement: number; score: number } | null = null;
      for (const employee of sectorStaff) {
        const days = cells[employee.id];
        if (employee.regime !== "5x2" || days?.[eventIndex] !== "F") continue;
        const offset = sundayOffset(dateFor(year, mon, eventDay));
        const start = eventDay - offset;
        const end = Math.min(count, start + 6);
        for (let replacement = Math.max(1, start); replacement <= end; replacement++) {
          const index = replacement - 1;
          if (index === eventIndex || days[index] !== "T" || forced.get(employee.id)?.has(replacement))
            continue;
          const candidate = [...days];
          candidate[eventIndex] = "T";
          candidate[index] = "F";
          if (!validFiveTwo(candidate)) continue;
          const iso = `${month}-${String(replacement).padStart(2, "0")}`;
          const breaksAnotherEvent = events.some((other) => {
            if (other.event_date !== iso || other.sector !== employee.sector) return false;
            const staffed = sectorStaff.filter((person) => {
              if (person.id === employee.id) return false;
              return cells[person.id]?.[index] === "T";
            }).length;
            return staffed < other.min_workers;
          });
          if (breaksAnotherEvent) continue;
          const score = replacementScore(employee, dateFor(year, mon, replacement));
          if (!best || score < best.score) best = { employee, replacement, score };
        }
      }
      if (!best) break;
      const days = cells[best.employee.id];
      if (!days) break;
      days[eventIndex] = "T";
      days[best.replacement - 1] = "F";
      working++;
    }
  }
  return cells;
}
