export const MEAL_VALUE = 16.7;
export const businesses = [
  "Posto",
  "Restaurante",
  "Peças e Acessórios",
  "Conveniência",
  "Bordados",
  "Montagem",
  "Condomínio",
  "PGE",
] as const;
export type Business = (typeof businesses)[number];

export type Meal = {
  id: string;
  date: string;
  business: Business;
  quantity: number;
  unit_value: number;
};
export type Sale = {
  id: string;
  date: string;
  item: string;
  quantity: number;
  amount: number;
  notes: string;
  created_by: string;
};

export const todayIso = () => {
  const d = new Date();
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};
export const currentMonth = () => todayIso().slice(0, 7);

/** Totais por negócio no mês: sempre os 8 negócios, mesmo sem lançamento. */
export function mealTotals(meals: Meal[]) {
  const rows = businesses.map((business) => {
    const list = meals.filter((m) => m.business === business);
    return {
      business,
      quantity: list.reduce((t, m) => t + m.quantity, 0),
      value: list.reduce((t, m) => t + m.quantity * m.unit_value, 0),
      days: list.filter((m) => m.quantity > 0).length,
    };
  });
  return {
    rows,
    quantity: rows.reduce((t, r) => t + r.quantity, 0),
    value: rows.reduce((t, r) => t + r.value, 0),
  };
}

export function saleTotals(sales: Sale[]) {
  const byItem = new Map<string, { item: string; quantity: number; amount: number }>();
  for (const s of sales) {
    const key = s.item.trim().toLowerCase();
    const cur = byItem.get(key) || { item: s.item.trim(), quantity: 0, amount: 0 };
    cur.quantity += s.quantity;
    cur.amount += s.amount;
    byItem.set(key, cur);
  }
  const byDay = new Map<string, number>();
  for (const s of sales) byDay.set(s.date, (byDay.get(s.date) || 0) + s.amount);
  return {
    amount: sales.reduce((t, s) => t + s.amount, 0),
    items: [...byItem.values()].sort((a, b) => b.amount - a.amount),
    days: byDay.size,
  };
}
