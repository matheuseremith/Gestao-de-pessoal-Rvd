import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Printer, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { extraQuery } from "@/lib/rvd-extra-query";
import { mutateExtra } from "@/lib/rvd-extra.functions";
import { businesses, currentMonth, mealTotals, MEAL_VALUE, todayIso, type Business } from "@/lib/rvd-extra";
import { dateLabel, money, monthLabel } from "@/lib/rvd";
import type { WorkspaceSearch } from "@/lib/rvd-search";

function defaultDate(month: string) {
  const today = todayIso();
  return today.startsWith(month) ? today : `${month}-01`;
}

export function MealsPage() {
  const search = useSearch({ strict: false }) as WorkspaceSearch;
  const navigate = useNavigate();
  const month = search.month || currentMonth();
  const { data } = useSuspenseQuery(extraQuery(month));
  const queryClient = useQueryClient();
  const save = useServerFn(mutateExtra);
  const [date, setDate] = useState(() => defaultDate(month));
  const [qty, setQty] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!date.startsWith(month)) setDate(defaultDate(month));
  }, [month, date]);
  useEffect(() => {
    const next: Record<string, string> = {};
    for (const m of data.meals) if (m.date === date) next[m.business] = String(m.quantity);
    setQty(next);
  }, [date, data.meals]);

  const totals = useMemo(() => mealTotals(data.meals), [data.meals]);
  const days = useMemo(() => {
    const map = new Map<string, Partial<Record<Business, number>>>();
    for (const m of data.meals) {
      const row = map.get(m.date) || {};
      row[m.business] = m.quantity;
      map.set(m.date, row);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [data.meals]);

  const mutation = useMutation({
    mutationFn: async () => {
      const current = new Map(data.meals.filter((m) => m.date === date).map((m) => [m.business, m.quantity]));
      const jobs = businesses.flatMap((business) => {
        const raw = (qty[business] ?? "").trim();
        if (raw === "") return [];
        const quantity = Number(raw);
        if (!Number.isInteger(quantity) || quantity < 0) throw new Error(`Quantidade inválida em ${business}.`);
        if (current.get(business) === quantity) return [];
        return [save({ data: { kind: "meal", date, business, quantity } })];
      });
      if (!jobs.length) throw new Error("Nada novo para salvar neste dia.");
      await Promise.all(jobs);
      return jobs.length;
    },
    onSuccess: (n) => {
      toast.success(`${n} lançamento${n > 1 ? "s" : ""} salvo${n > 1 ? "s" : ""}.`);
      void queryClient.invalidateQueries({ queryKey: ["rvd-extra"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar."),
  });

  const title = `REFEIÇÕES INTERNAS ${monthLabel(month).split(" de ")[0]?.toUpperCase()}`;
  const dayTotal = businesses.reduce((t, b) => t + (Number((qty[b] ?? "").trim()) || 0), 0);

  return (
    <main className="page-content">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <h1 className="page-title">Refeição interna</h1>
          <p className="subtitle">
            Quantidade de refeições por negócio · valor de {money(MEAL_VALUE)} por refeição
          </p>
        </div>
        <div className="flex items-end gap-3">
          <label className="form-field">
            Mês
            <input
              type="month"
              value={month}
              onChange={(e) => {
                if (e.target.value)
                  void navigate({ to: "/refeicoes", search: { month: e.target.value } });
              }}
            />
          </label>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer /> Relatório em PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_1.1fr] gap-5">
        <section className="panel p-5 no-print">
          <h2 className="section-title">Lançar o dia</h2>
          <p className="text-[11px] text-muted-foreground mt-1 mb-4">
            Informe só a quantidade. O valor é calculado. Salvar de novo no mesmo dia substitui o
            número anterior do negócio.
          </p>
          <label className="form-field mb-4 max-w-[220px]">
            Data
            <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </label>
          <div className="space-y-2">
            {businesses.map((b) => {
              const n = Number((qty[b] ?? "").trim()) || 0;
              return (
                <div key={b} className="grid grid-cols-[1fr_110px_110px] gap-3 items-center">
                  <span className="text-sm font-medium">{b}</span>
                  <input
                    className="filter-input text-right"
                    inputMode="numeric"
                    placeholder="0"
                    aria-label={`Quantidade ${b}`}
                    value={qty[b] ?? ""}
                    onChange={(e) =>
                      setQty({ ...qty, [b]: e.target.value.replace(/[^0-9]/g, "").slice(0, 6) })
                    }
                  />
                  <span className="text-xs text-muted-foreground text-right">{money(n * MEAL_VALUE)}</span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between border-t border-border mt-4 pt-4">
            <span className="text-xs text-muted-foreground">
              Dia {dateLabel(date)} · {dayTotal} refeições · <b className="text-foreground">{money(dayTotal * MEAL_VALUE)}</b>
            </span>
            <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
              <Save /> {mutation.isPending ? "Salvando..." : "Salvar lançamentos"}
            </Button>
          </div>
        </section>

        <section className="panel p-5 meal-report">
          <div className="print-heading text-center">
            <img src="/logo-grupo-decio.png" alt="Grupo Decio" className="mx-auto h-14" />
            <div className="font-bold text-sm mt-3">{title}</div>
          </div>
          <div className="flex flex-wrap gap-6 items-start">
            <table className="report-table">
              <thead>
                <tr>
                  <th colSpan={3} className="report-blue">REFEIÇÕES INTERNAS</th>
                </tr>
                <tr>
                  <th className="report-gray">C.C</th>
                  <th className="report-gray">QTD</th>
                  <th className="report-gray">VALOR</th>
                </tr>
              </thead>
              <tbody>
                {totals.rows.map((r) => (
                  <tr key={r.business}>
                    <td>{r.business.toUpperCase()}</td>
                    <td>{r.quantity}</td>
                    <td>{money(r.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="report-table report-total">
              <thead>
                <tr>
                  <th className="report-blue">VALOR TOTAL</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="report-red">{money(totals.value)}</td>
                </tr>
                <tr>
                  <td className="text-[11px]">{totals.quantity} refeições</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="panel mt-5 overflow-hidden no-print">
        <div className="p-5">
          <h2 className="section-title">Lançamentos de {monthLabel(month)}</h2>
          <p className="text-[11px] text-muted-foreground mt-1">Quantidade por dia e por negócio</p>
        </div>
        {days.length ? (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Data</th>
                  {businesses.map((b) => (
                    <th key={b}>{b}</th>
                  ))}
                  <th>Total</th>
                  <th>Valor</th>
                </tr>
              </thead>
              <tbody>
                {days.map(([d, row]) => {
                  const total = businesses.reduce((t, b) => t + (row[b] || 0), 0);
                  return (
                    <tr key={d}>
                      <td className="whitespace-nowrap">
                        <button className="underline-offset-2 hover:underline" onClick={() => setDate(d)}>
                          {dateLabel(d)}
                        </button>
                      </td>
                      {businesses.map((b) => (
                        <td key={b}>{row[b] ?? "—"}</td>
                      ))}
                      <td className="font-medium">{total}</td>
                      <td className="whitespace-nowrap">{money(total * MEAL_VALUE)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state border-t border-border">Nenhum lançamento neste mês.</div>
        )}
      </section>
    </main>
  );
}
