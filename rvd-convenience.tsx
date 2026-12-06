import { useMemo, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { extraQuery } from "@/lib/rvd-extra-query";
import { mutateExtra } from "@/lib/rvd-extra.functions";
import { currentMonth, saleTotals, todayIso, type Sale } from "@/lib/rvd-extra";
import { dateLabel, money, monthLabel, quantityLabel } from "@/lib/rvd";
import type { WorkspaceSearch } from "@/lib/rvd-search";

const parseNumber = (v: string) => {
  const n = Number(v.trim().replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
type Form = { id?: string; date: string; item: string; quantity: string; amount: string; notes: string };
const blank = (): Form => ({ date: todayIso(), item: "", quantity: "1", amount: "", notes: "" });

export function ConveniencePage() {
  const search = useSearch({ strict: false }) as WorkspaceSearch;
  const navigate = useNavigate();
  const month = search.month || currentMonth();
  const { data } = useSuspenseQuery(extraQuery(month));
  const queryClient = useQueryClient();
  const save = useServerFn(mutateExtra);
  const manager = data.role === "manager";
  const [form, setForm] = useState<Form>(blank);
  const [filter, setFilter] = useState("");
  const totals = useMemo(() => saleTotals(data.sales), [data.sales]);
  const known = useMemo(() => [...new Set(data.sales.map((s) => s.item))].sort(), [data.sales]);
  const list = data.sales.filter(
    (s) => !filter || `${s.item} ${s.notes}`.toLowerCase().includes(filter.toLowerCase()),
  );

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["rvd-extra"] });
  const submit = useMutation({
    mutationFn: async () => {
      const quantity = parseNumber(form.quantity);
      const amount = parseNumber(form.amount);
      if (!form.item.trim()) throw new Error("Informe o item vendido.");
      if (!Number.isFinite(amount) || amount < 0) throw new Error("Informe o valor.");
      if (!Number.isFinite(quantity) || quantity < 0) throw new Error("Quantidade inválida.");
      await save({
        data: {
          kind: "sale",
          ...(form.id ? { id: form.id } : {}),
          date: form.date,
          item: form.item,
          quantity,
          amount,
          notes: form.notes,
        },
      });
    },
    onSuccess: () => {
      toast.success(form.id ? "Venda atualizada." : "Venda lançada.");
      setForm({ ...blank(), date: form.date });
      refresh();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar."),
  });
  const remove = useMutation({
    mutationFn: (id: string) => save({ data: { kind: "sale_delete", id } }),
    onSuccess: () => {
      toast.success("Lançamento excluído.");
      refresh();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não foi possível excluir."),
  });
  const edit = (s: Sale) =>
    setForm({
      id: s.id,
      date: s.date,
      item: s.item,
      quantity: String(s.quantity).replace(".", ","),
      amount: String(s.amount).replace(".", ","),
      notes: s.notes,
    });
  const canEdit = (s: Sale) => manager || s.created_by === data.userId;

  return (
    <main className="page-content">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Vendas da conveniência</h1>
          <p className="subtitle">Lance o item vendido, a quantidade e o valor</p>
        </div>
        <label className="form-field">
          Mês
          <input
            type="month"
            value={month}
            onChange={(e) => {
              if (e.target.value)
                void navigate({ to: "/conveniencia", search: { month: e.target.value } });
            }}
          />
        </label>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <div className="panel metric">
          <span className="text-xs font-medium text-muted-foreground">Vendas no mês</span>
          <div className="metric-number">{money(totals.amount)}</div>
          <div className="text-[10px] text-muted-foreground mt-2">{monthLabel(month)}</div>
        </div>
        <div className="panel metric">
          <span className="text-xs font-medium text-muted-foreground">Lançamentos</span>
          <div className="metric-number">{data.sales.length}</div>
          <div className="text-[10px] text-muted-foreground mt-2">{totals.days} dias com venda</div>
        </div>
        <div className="panel metric">
          <span className="text-xs font-medium text-muted-foreground">Itens diferentes</span>
          <div className="metric-number">{totals.items.length}</div>
          <div className="text-[10px] text-muted-foreground mt-2">no mês</div>
        </div>
        <div className="panel metric">
          <span className="text-xs font-medium text-muted-foreground">Item que mais vendeu</span>
          <div className="text-lg font-semibold mt-3 leading-tight">{totals.items[0]?.item || "—"}</div>
          <div className="text-[10px] text-muted-foreground mt-2">
            {totals.items[0] ? money(totals.items[0].amount) : "sem vendas"}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_1.3fr] gap-5">
        <section className="panel p-5">
          <div className="flex items-center justify-between">
            <h2 className="section-title">{form.id ? "Editar lançamento" : "Novo lançamento"}</h2>
            {form.id && (
              <Button variant="ghost" size="sm" onClick={() => setForm(blank())}>
                <X /> Cancelar edição
              </Button>
            )}
          </div>
          <form
            className="grid grid-cols-2 gap-4 mt-4"
            onSubmit={(e) => {
              e.preventDefault();
              submit.mutate();
            }}
          >
            <label className="form-field">
              Data
              <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </label>
            <label className="form-field">
              Valor (R$)
              <input inputMode="decimal" required placeholder="0,00" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </label>
            <label className="form-field col-span-2">
              Item vendido
              <input list="itens-conveniencia" required maxLength={150} placeholder="Ex.: Água mineral 500 ml" value={form.item} onChange={(e) => setForm({ ...form, item: e.target.value })} />
              <datalist id="itens-conveniencia">
                {known.map((i) => (
                  <option key={i} value={i} />
                ))}
              </datalist>
            </label>
            <label className="form-field">
              Quantidade
              <input inputMode="decimal" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            </label>
            <label className="form-field">
              Observação (opcional)
              <input maxLength={500} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </label>
            <div className="col-span-2 flex justify-end">
              <Button type="submit" disabled={submit.isPending}>
                <Plus /> {submit.isPending ? "Salvando..." : form.id ? "Salvar alterações" : "Lançar venda"}
              </Button>
            </div>
          </form>

          <h3 className="text-xs font-semibold mt-7 mb-3">Itens do mês</h3>
          {totals.items.length ? (
            <div className="space-y-2 max-h-[260px] overflow-y-auto">
              {totals.items.map((i) => (
                <div key={i.item} className="flex justify-between text-xs gap-3">
                  <span className="truncate">{i.item}</span>
                  <span className="text-muted-foreground whitespace-nowrap">
                    {quantityLabel(i.quantity)} un · <b className="text-foreground">{money(i.amount)}</b>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Nenhuma venda lançada neste mês.</p>
          )}
        </section>

        <section className="panel overflow-hidden">
          <div className="p-5 flex flex-wrap gap-3 items-center justify-between">
            <h2 className="section-title">Lançamentos de {monthLabel(month)}</h2>
            <input className="filter-input max-w-[220px]" placeholder="Buscar item" value={filter} onChange={(e) => setFilter(e.target.value)} />
          </div>
          {list.length ? (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Item</th>
                    <th>Qtd</th>
                    <th>Valor</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.id}>
                      <td className="whitespace-nowrap">{dateLabel(s.date)}</td>
                      <td>
                        <div className="font-medium">{s.item}</div>
                        {s.notes && <div className="text-[10px] text-muted-foreground mt-1">{s.notes}</div>}
                      </td>
                      <td>{quantityLabel(s.quantity)}</td>
                      <td className="whitespace-nowrap">{money(s.amount)}</td>
                      <td>
                        <div className="flex gap-1">
                          {canEdit(s) && (
                            <Button variant="ghost" size="icon" title="Editar" aria-label={`Editar ${s.item}`} onClick={() => edit(s)}>
                              <Pencil className="size-3.5" />
                            </Button>
                          )}
                          {manager && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Excluir"
                              aria-label={`Excluir ${s.item}`}
                              onClick={() => {
                                if (window.confirm(`Excluir o lançamento de ${s.item}?`)) remove.mutate(s.id);
                              }}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state border-t border-border">Nenhuma venda encontrada.</div>
          )}
        </section>
      </div>
    </main>
  );
}
