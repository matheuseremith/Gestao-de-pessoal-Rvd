import { useState } from "react";
import { useSearch, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Plus,
  CalendarDays,
  Download,
  RefreshCw,
  Search,
  Printer,
  AlertTriangle,
  ClipboardList,
  Trash2,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { rvdQuery } from "@/lib/rvd-query";
import { mutateRvd, mutationSchema, type RvdMutation } from "@/lib/rvd.functions";
import {
  categories,
  certificateDates,
  declarationOutcomes,
  monthLabel,
  dateLabel,
  scheduleAlerts,
  printGroups,
  regimeCounts,
  visibleInPrint,
  shortName,
  effectiveShift,
  type Employee,
  type Entry,
  type ScheduleEventInput,
} from "@/lib/rvd";
import { Dashboard } from "./rvd-dashboard";
import { EntriesTable } from "./rvd-entries-table";
export type View = "dashboard" | "entries" | "schedule" | "team" | "print" | "access";
const titles: Record<View, string> = {
  dashboard: "Visão geral",
  entries: "Lançamentos",
  schedule: "Escala de trabalho",
  team: "Colaboradores",
  print: "Impressão",
  access: "Acessos da equipe",
};
const descriptions: Record<View, string> = {
  dashboard: "Acompanhe sua equipe e os registros do mês.",
  entries: "Ocorrências da equipe, extras e abastecimentos.",
  schedule: "Planejamento e horários da equipe, por setor.",
  team: "Quadro de colaboradores do Restaurante Rio Verde.",
  print: "Escala mensal organizada por setor.",
  access: "Pessoas autorizadas a preencher e acompanhar os registros.",
};
type EntryForm = {
  id?: string;
  date: string;
  employee_id: string;
  category: Entry["category"];
  days: number;
  amount: number;
  quantity_kg: number;
  declaration_hours: number;
  declaration_outcome: "" | (typeof declarationOutcomes)[number];
  notes: string;
  end_date: string;
};
const newForm = (month: string): EntryForm => ({
  date: `${month}-03`,
  employee_id: "",
  category: "Falta",
  days: 1,
  amount: 0,
  quantity_kg: 0,
  declaration_hours: 0,
  declaration_outcome: "",
  notes: "",
  end_date: "",
});
const shiftTone = (value: string) => {
  if (value === "T") return "work";
  if (value === "F") return "off";
  if (value === "–" || value === "PD") return "inactive";
  if (value === "FA") return "absent";
  if (value === "AT") return "justified";
  return "leave";
};
const emptyEvent = (month: string): ScheduleEventInput => ({
  event_date: "",
  sector: "Atendimento",
  min_workers: 1,
  employee_ids: [],
  notes: "",
});
export function Workspace({ view }: { view: View }) {
  const search = useSearch({ strict: false });
  const month = search.month || "2026-12";
  const navigate = useNavigate();
  const { data, refetch, isFetching } = useSuspenseQuery(rvdQuery(month));
  const queryClient = useQueryClient();
  const write = useServerFn(mutateRvd);
  const mutation = useMutation({
    mutationFn: (payload: RvdMutation) => write({ data: mutationSchema.parse(payload) }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["rvd"] }),
    onError: (e) => toast.error(e.message),
  });
  const manager = data.role === "manager";
  const schedule = data.schedules.find((s) => s.month === month);
  const [entryOpen, setEntryOpen] = useState(false);
  const [form, setForm] = useState<EntryForm>(() => newForm(month));
  const [teamOpen, setTeamOpen] = useState(false);
  const [person, setPerson] = useState<Employee | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [nextMonth, setNextMonth] = useState("2027-01");
  const [eventDraft, setEventDraft] = useState<ScheduleEventInput>(() => emptyEvent("2027-01"));
  const [eventList, setEventList] = useState<ScheduleEventInput[]>([]);
  const [shift, setShift] = useState<{ employee: Employee; day: number } | null>(null);
  const [invite, setInvite] = useState("");
  const [printType, setPrintType] = useState("scale");
  const employees = data.employees;
  const selectedEmployees = employees.filter(
    (e) =>
      (!search.sector || e.sector === search.sector) &&
      (!search.q ||
        `${e.name} ${e.job} ${e.sector}`.toLowerCase().includes(search.q.toLowerCase())),
  );
  const regimes = regimeCounts(employees);
  const entries = data.entries.filter(
    (e) =>
      e.date.startsWith(month) &&
      (!search.category || e.category === search.category) &&
      (!search.pending || !e.review) &&
      (!search.sector || employees.find((p) => p.id === e.employee_id)?.sector === search.sector) &&
      (!search.q ||
        `${employees.find((p) => p.id === e.employee_id)?.name || ""} ${e.notes} ${e.category}`
          .toLowerCase()
          .includes(search.q.toLowerCase())),
  );
  const scheduleEvents = data.events.filter((event) => event.schedule_id === schedule?.id);
  const alerts = scheduleAlerts(employees, schedule, scheduleEvents, data.entries);
  const updateSearch = (values: Record<string, string | boolean | undefined>) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...values }) });
  const createEntry = () => {
    setForm(newForm(month));
    setEntryOpen(true);
  };
  const editEntry = (e: Entry) => {
    setForm({ ...e, employee_id: e.employee_id || "", end_date: e.end_date || "" });
    setEntryOpen(true);
  };
  const review = (e: Entry, r: "Conferido" | "Corrigir") =>
    mutation.mutate(
      { kind: "review", id: e.id, review: r },
      {
        onSuccess: () =>
          toast.success(r === "Conferido" ? "Lançamento conferido." : "Correção solicitada."),
      },
    );
  const saveEntry = async (event: React.FormEvent) => {
    event.preventDefault();
    const end_date =
      form.category === "Atestado"
        ? certificateDates(form.date, form.days).end_date
        : form.end_date ||
          (form.days > 1
            ? new Date(Date.parse(`${form.date}T12:00:00Z`) + (form.days - 1) * 864e5)
                .toISOString()
                .slice(0, 10)
            : null);
    const payload = mutationSchema.safeParse({
      ...form,
      kind: "entry",
      employee_id: form.employee_id || null,
      days: form.category === "Declaração" ? 0 : form.days,
      quantity_kg: form.category === "Gás" ? form.quantity_kg : 0,
      declaration_hours: form.category === "Declaração" ? form.declaration_hours : 0,
      declaration_outcome: form.category === "Declaração" ? form.declaration_outcome : "",
      end_date,
    });
    if (!payload.success) {
      toast.error(payload.error.issues[0]?.message || "Confira os campos.");
      return;
    }
    try {
      await mutation.mutateAsync(payload.data);
      setEntryOpen(false);
      toast.success("Lançamento salvo.");
    } catch {}
  };
  const exportCsv = () => {
    const rows = [
      [
        "Data",
        "Colaborador",
        "Setor",
        "Ocorrência",
        "Dias",
        "Valor (R$)",
        "Quantidade (kg)",
        "Horas da declaração",
        "Desfecho da declaração",
        "Término do atestado",
        "Retorno do atestado",
        "Conferência",
        "Observação",
      ],
      ...entries.map((e) => {
        const p = employees.find((x) => x.id === e.employee_id);
        const certificate = e.category === "Atestado" ? certificateDates(e.date, e.days) : null;
        return [
          dateLabel(e.date),
          p?.name || "Gás",
          p?.sector || "",
          e.category,
          e.days,
          e.amount,
          e.category === "Gás" ? e.quantity_kg : "",
          e.category === "Declaração" ? e.declaration_hours : "",
          e.category === "Declaração" ? e.declaration_outcome : "",
          certificate ? dateLabel(certificate.end_date) : "",
          certificate ? dateLabel(certificate.return_date) : "",
          e.review || "A conferir",
          e.notes,
        ];
      }),
    ];
    const csv =
      "\uFEFF" +
      rows
        .map((r) =>
          r
            .map((v) => {
              const raw = String(v);
              const safe = /^[=+@\-]/.test(raw) ? `'${raw}` : raw;
              return `"${safe.replaceAll('"', '""')}"`;
            })
            .join(";"),
        )
        .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `RVD-lancamentos-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  function ScheduleTable({ list, editable }: { list: Employee[]; editable: boolean }) {
    const dayCount = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
    const effective = (employee: Employee, day: number) => {
      const iso = `${month}-${String(day + 1).padStart(2, "0")}`;
      return effectiveShift(
        employee.id,
        iso,
        schedule?.cells[employee.id]?.[day] || "–",
        data.entries,
      );
    };
    return (
      <div className="overflow-x-auto print-scroll">
        <table className="schedule-table">
          <thead>
            <tr>
              <th className="employee-col">Colaborador / horário</th>
              {Array.from({ length: dayCount }, (_, i) => (
                <th key={i}>
                  {String(i + 1).padStart(2, "0")}
                  <br />
                  <span className="text-[8px]">
                    {new Date(`${month}-${String(i + 1).padStart(2, "0")}T12:00:00`)
                      .toLocaleDateString("pt-BR", { weekday: "short" })
                      .replace(".", "")}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.map((e) => (
              <tr key={e.id}>
                <td className="employee-col">
                  <div className="font-medium" title={e.name}>{shortName(e.name)}</div>
                  <div className="text-[9px] text-muted-foreground">
                    {e.start_time}–{e.end_time} · {e.regime}
                  </div>
                </td>
                {Array.from({ length: dayCount }, (_, i) => {
                  const value = effective(e, i);
                  return (
                    <td key={i}>
                      {editable ? (
                        <Button
                          variant="ghost"
                          className={`shift-cell ${shiftTone(value)}`}
                          title={`${shortName(e.name)} · ${i + 1}/${month.slice(5)} · ${value}`}
                          aria-label={`Alterar ${shortName(e.name)} dia ${i + 1}`}
                          onClick={() => setShift({ employee: e, day: i })}
                        >
                          {value}
                        </Button>
                      ) : (
                        <span className={`shift-cell ${shiftTone(value)}`}>{value}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th className="employee-col">Pessoas trabalhando</th>
              {Array.from({ length: dayCount }, (_, i) => (
                <th key={i}>{list.filter((e) => !e.vacancy && effective(e, i) === "T").length}</th>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    );
  }
  return (
    <main className="page-content">
      <div className="no-print">
        <div className="flex flex-wrap justify-between gap-4 items-start mb-6">
          <div>
            <div className="flex gap-2 items-center mb-2 text-[10px] text-muted-foreground">
              <span className="w-1.5 h-1.5 bg-primary rounded-full" /> PAINEL DA EQUIPE
            </div>
            <h1 className="page-title">{titles[view]}</h1>
            <p className="subtitle">{descriptions[view]}</p>
          </div>
          <div className="flex gap-2 items-center pt-2">
            {view === "print" ? (
              <Button onClick={() => window.print()}>
                <Printer />
                Imprimir
              </Button>
            ) : view === "schedule" ? (
              <div className="flex flex-wrap gap-2">
                {schedule?.status === "Rascunho" && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setNextMonth(month);
                      setEventDraft(emptyEvent(month));
                      setEventList([]);
                      setGenerateOpen(true);
                    }}
                  >
                    <Plus />
                    Adicionar evento
                  </Button>
                )}
                <Button onClick={() => setGenerateOpen(true)}>
                  <Plus />
                  Criar escala mensal
                </Button>
              </div>
            ) : view === "team" ? (
              manager && (
                <Button
                  onClick={() => {
                    setPerson(null);
                    setTeamOpen(true);
                  }}
                >
                  <Plus />
                  Adicionar colaborador
                </Button>
              )
            ) : view !== "access" ? (
              <>
                <Button variant="outline" onClick={exportCsv}>
                  <Download />
                  Exportar
                </Button>
                <Button onClick={createEntry}>
                  <Plus />
                  Novo lançamento
                </Button>
              </>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-3 items-center mb-6">
          <div className="flex items-center gap-2 bg-card border border-border rounded-md px-3 h-10">
            <CalendarDays size={15} className="text-muted-foreground" />
            <input
              type="month"
              aria-label="Mês de referência"
              value={month}
              onChange={(e) => updateSearch({ month: e.target.value })}
              className="bg-transparent text-xs outline-none w-[144px]"
            />
          </div>
          {view !== "access" && (
            <>
              <select
                className="filter-input max-w-[170px] h-10"
                aria-label="Setor"
                value={search.sector || ""}
                onChange={(e) => updateSearch({ sector: e.target.value })}
              >
                <option value="">Todos os setores</option>
                {[...new Set(employees.map((e) => e.sector))].sort().map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <div className="relative flex-1 max-w-[260px]">
                <Search size={14} className="absolute left-3 top-3.5 text-muted-foreground" />
                <input
                  className="filter-input h-10 pl-9"
                  aria-label="Buscar por nome ou texto"
                  placeholder="Buscar por nome ou texto..."
                  value={search.q || ""}
                  onChange={(e) => updateSearch({ q: e.target.value })}
                />
              </div>
            </>
          )}
          <Button
            variant="ghost"
            size="icon"
            title="Atualizar dados"
            aria-label="Atualizar dados"
            onClick={() => void refetch()}
          >
            <RefreshCw className={isFetching ? "animate-spin" : ""} />
          </Button>
          <div className="ml-auto text-[10px] flex items-center gap-1.5 text-muted-foreground">
            <CheckCircle2 size={12} className="text-primary" />
            Dados compartilhados
          </div>
        </div>
      </div>
      {view === "dashboard" && (
        <Dashboard
          employees={selectedEmployees}
          entries={entries}
          scheduleEntries={data.entries}
          schedule={schedule}
          month={month}
          onNew={createEntry}
          onEdit={editEntry}
          onReview={review}
          manager={manager}
        />
      )}
      {view === "entries" && (
        <>
          <div className="flex flex-wrap gap-2 mb-5">
            <Button
              variant={!search.category ? "secondary" : "ghost"}
              size="sm"
              onClick={() => updateSearch({ category: "" })}
            >
              Todos{" "}
              <span className="text-muted-foreground">
                {data.entries.filter((e) => e.date.startsWith(month)).length}
              </span>
            </Button>
            {categories.map((c) => (
              <Button
                key={c}
                variant={search.category === c ? "secondary" : "ghost"}
                size="sm"
                onClick={() => updateSearch({ category: c })}
              >
                {c}
              </Button>
            ))}
          </div>
          <div className="panel overflow-hidden">
            <div className="px-5 py-4 flex items-center justify-between">
              <h2 className="section-title">Registros · {monthLabel(month)}</h2>
              <label className="text-xs flex gap-2 items-center">
                <input
                  type="checkbox"
                  checked={!!search.pending}
                  onChange={(e) => updateSearch({ pending: e.target.checked })}
                />
                A conferir
              </label>
            </div>
            {entries.length ? (
              <EntriesTable
                entries={entries}
                employees={employees}
                onEdit={editEntry}
                onReview={review}
                manager={manager}
              />
            ) : (
              <div className="empty-state border-t border-border">
                <ClipboardList size={28} />
                <p>Nenhum lançamento encontrado.</p>
                <Button variant="outline" size="sm" className="mt-4" onClick={createEntry}>
                  <Plus />
                  Novo lançamento
                </Button>
              </div>
            )}
          </div>
        </>
      )}
      {view === "schedule" && (
        <>
          <div className="grid grid-cols-2 gap-3 mb-5 max-w-md" aria-label="Pessoas por regime">
            <section className="panel px-4 py-3">
              <p className="text-[10px] uppercase text-muted-foreground">Regime 5x2</p>
              <p className="text-2xl font-semibold mt-1">{regimes["5x2"]}</p>
              <p className="text-[10px] text-muted-foreground">pessoas ativas</p>
            </section>
            <section className="panel px-4 py-3">
              <p className="text-[10px] uppercase text-muted-foreground">Regime 12x36</p>
              <p className="text-2xl font-semibold mt-1">{regimes["12x36"]}</p>
              <p className="text-[10px] text-muted-foreground">pessoas ativas</p>
            </section>
          </div>
          <div className="flex flex-wrap gap-3 items-center justify-between mb-4">
            <h2 className="section-title capitalize">
              {monthLabel(month)}{" "}
              <span className="soft-tag ml-2">{schedule?.status || "Sem escala"}</span>
            </h2>
            <span className="text-[10px] text-muted-foreground">
              T trabalha · F folga · FÉR férias · AT atestado · FA falta · LM maternidade · IN INSS · PD pedido de demissão
            </span>
          </div>
          {schedule ? (
            <div className="panel p-3">
              <ScheduleTable list={selectedEmployees.filter((e) => e.active)} editable />
            </div>
          ) : (
            <div className="panel empty-state">
              <CalendarDays size={30} />
              Ainda não existe uma escala para este mês.
              <div>
                <Button
                  className="mt-4"
                  onClick={() => {
                    setNextMonth(month);
                    setGenerateOpen(true);
                  }}
                >
                  <Plus />
                  Criar escala
                </Button>
              </div>
            </div>
          )}
          {scheduleEvents.length > 0 && (
            <section className="mt-5 border border-border rounded-md bg-card p-5">
              <h2 className="section-title">Dias de evento ou maior movimento</h2>
              <ul className="text-xs text-muted-foreground mt-3 space-y-2">
                {scheduleEvents.map((event) => (
                  <li key={event.id}>
                    <b className="text-foreground">{dateLabel(event.event_date)} · {event.sector}</b>
                    {event.min_workers > 0 && ` · mínimo de ${event.min_workers} pessoas`}
                    {event.employee_ids.length > 0 &&
                      ` · obrigatórios: ${event.employee_ids
                        .map((id) => employees.find((e) => e.id === id)?.name)
                        .filter(Boolean)
                        .join(", ")}`}
                    {event.notes && ` · ${event.notes}`}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="mt-5 border border-border rounded-md bg-card p-5">
            <div className="flex gap-2 items-center">
              <AlertTriangle size={16} className="text-warning" />
              <h2 className="section-title">Conferência da escala · {alerts.length} alertas</h2>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Dezembro: 6x1 até 15/12; novos regimes a partir de 16/12. A escala original foi
              preservada.
            </p>
            <ul className="text-xs text-muted-foreground mt-4 space-y-2">
              {alerts.map((a, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-warning">•</span>
                  {a}
                </li>
              ))}
            </ul>
            {!alerts.length && (
              <p className="text-xs text-primary mt-3">
                Nenhum conflito nas verificações realizadas.
              </p>
            )}
          </section>
        </>
      )}
      {view === "team" && (
        <section className="panel overflow-hidden">
          <div className="p-5 flex justify-between">
            <h2 className="section-title">Quadro da equipe</h2>
            <span className="soft-tag">
              {employees.filter((e) => e.active && !e.vacancy).length} / 55 pessoas
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Colaborador</th>
                  <th>Setor / função</th>
                  <th>Regime</th>
                  <th>Horário</th>
                  <th>Almoço</th>
                  <th>Situação</th>
                  {manager && <th>Alterar</th>}
                </tr>
              </thead>
              <tbody>
                {selectedEmployees.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <div className="flex gap-3 items-center">
                        <span className="avatar-small">{e.name.slice(0, 2).toUpperCase()}</span>
                        <b className="font-medium whitespace-nowrap">{e.name}</b>
                      </div>
                    </td>
                    <td>
                      {e.sector}
                      <p className="text-[10px] text-muted-foreground mt-1">{e.job}</p>
                    </td>
                    <td>{e.regime}</td>
                    <td className="whitespace-nowrap">
                      {e.start_time}–{e.end_time}
                    </td>
                    <td>{e.lunch_time}</td>
                    <td>
                      <span className={`soft-tag ${e.vacancy ? "pending" : ""}`}>
                        {e.vacancy ? "Vaga em aberto" : e.active ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    {manager && (
                      <td>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setPerson(e);
                            setTeamOpen(true);
                          }}
                        >
                          Editar
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {view === "print" && (
        <>
          <div className="no-print flex gap-2 mb-5">
            <Button
              variant={printType === "scale" ? "secondary" : "ghost"}
              onClick={() => setPrintType("scale")}
            >
              Escala por setor
            </Button>
            <Button
              variant={printType === "entries" ? "secondary" : "ghost"}
              onClick={() => setPrintType("entries")}
            >
              Relatório de lançamentos
            </Button>
          </div>
          {printType === "scale" ? (
            schedule ? (
              printGroups.map((g, i) => (
                <section className="print-page mb-7" key={i}>
                  <div className="mb-3">
                    <h2 className="section-title">Restaurante Rio Verde · {monthLabel(month)}</h2>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      Página {i + 1} · {g.name} · T trabalha | F folga | FÉR férias | AT
                      atestado | FA falta | LM maternidade | IN INSS | PD pedido de demissão
                    </p>
                  </div>
                  <ScheduleTable
                    list={employees.filter(
                      (e) => g.sectors.includes(e.sector) && e.active && visibleInPrint(e),
                    )}
                    editable={false}
                  />
                </section>
              ))
            ) : (
              <div className="empty-state">Selecione um mês que tenha escala.</div>
            )
          ) : (
            <>
              <h2 className="section-title mb-4">
                Restaurante Rio Verde · Lançamentos · {monthLabel(month)}
              </h2>
              <EntriesTable
                entries={entries}
                employees={employees}
                onEdit={editEntry}
                onReview={review}
                manager={manager}
              />
            </>
          )}
        </>
      )}
      {view === "access" && (
        <section className="panel p-6 max-w-3xl">
          <h2 className="section-title">Autorização de acesso</h2>
          {manager ? (
            <>
              <form
                className="flex flex-wrap items-end gap-3 my-6"
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await mutation.mutateAsync({ kind: "invite", email: invite });
                    setInvite("");
                    toast.success("E-mail autorizado como assistente.");
                  } catch {}
                }}
              >
                <label className="form-field flex-1 min-w-[200px]">
                  E-mail da assistente
                  <input
                    type="email"
                    required
                    value={invite}
                    maxLength={255}
                    placeholder="nome@empresa.com.br"
                    onChange={(e) => setInvite(e.target.value)}
                  />
                </label>
                <Button type="submit" disabled={mutation.isPending}>
                  <Plus />
                  Autorizar assistente
                </Button>
              </form>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>E-mail autorizado</th>
                    <th>Acesso</th>
                  </tr>
                </thead>
                <tbody>
                  {data.invites.map((i) => (
                    <tr key={i.email}>
                      <td>{i.email}</td>
                      <td>
                        <span className="soft-tag">
                          {i.role === "manager" ? "Gerente" : "Assistente"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-xs text-muted-foreground mt-5">
                A assistente entra com o e-mail autorizado. A conferência dos lançamentos fica com o
                gerente.
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground mt-4">
              Seu acesso é de assistente. A autorização de novos acessos é feita pelo gerente.
            </p>
          )}
        </section>
      )}
      <Dialog open={entryOpen} onOpenChange={setEntryOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto bg-card">
          <DialogTitle>{form.id ? "Editar lançamento" : "Novo lançamento"}</DialogTitle>
          <DialogDescription>Registro da equipe · Restaurante Rio Verde</DialogDescription>
          <form onSubmit={saveEntry} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <label className="form-field">
                Tipo de lançamento
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value as Entry["category"] })
                  }
                >
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                Data
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </label>
            </div>
            {form.category !== "Gás" && (
              <label className="form-field">
                Colaborador
                <select
                  required
                  value={form.employee_id}
                  onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                >
                  <option value="">Selecione o colaborador</option>
                  {employees
                    .filter((e) => e.active && !e.vacancy)
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name} · {e.sector}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {form.employee_id && (
              <p className="text-[11px] text-muted-foreground">
                Na escala:{" "}
                {data.schedules.find((s) => s.month === form.date.slice(0, 7))?.cells[
                  form.employee_id
                ]?.[Number(form.date.slice(8)) - 1] || "sem escala"}{" "}
                · {employees.find((e) => e.id === form.employee_id)?.start_time}–
                {employees.find((e) => e.id === form.employee_id)?.end_time}
              </p>
            )}
            {["Extra", "Gás"].includes(form.category) && (
              <div className="grid grid-cols-2 gap-4">
                <label className="form-field">
                  Valor (R$)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                  />
                </label>
                {form.category === "Gás" && (
                  <label className="form-field">
                    Quantidade de gás (kg)
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={form.quantity_kg || ""}
                      onChange={(e) => setForm({ ...form, quantity_kg: Number(e.target.value) })}
                    />
                  </label>
                )}
              </div>
            )}
            {form.category === "Atestado" && (
              <>
                <label className="form-field">
                  Quantidade de dias do atestado
                  <input
                    type="number"
                    min="1"
                    max="3660"
                    required
                    value={form.days}
                    onChange={(e) => setForm({ ...form, days: Number(e.target.value) })}
                  />
                </label>
                <div className="bg-info-soft text-info text-xs p-3 rounded-md" aria-live="polite">
                  Término: <b>{dateLabel(certificateDates(form.date, form.days).end_date)}</b>
                  <span className="mx-2">·</span>
                  Retorno: <b>{dateLabel(certificateDates(form.date, form.days).return_date)}</b>
                  <p className="mt-1">O retorno é no dia seguinte ao término, sem descontar dias.</p>
                </div>
              </>
            )}
            {form.category === "Declaração" && (
              <div className="grid grid-cols-2 gap-4">
                <label className="form-field">
                  Quantidade de horas
                  <input
                    type="number"
                    min="0.25"
                    max="999"
                    step="0.25"
                    required
                    value={form.declaration_hours || ""}
                    onChange={(e) =>
                      setForm({ ...form, declaration_hours: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="form-field">
                  O que aconteceu com o colaborador?
                  <select
                    required
                    value={form.declaration_outcome}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        declaration_outcome: e.target.value as EntryForm["declaration_outcome"],
                      })
                    }
                  >
                    <option value="">Selecione o desfecho</option>
                    {declarationOutcomes.map((outcome) => (
                      <option key={outcome}>{outcome}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {["Licença-maternidade", "Afastamento INSS"].includes(form.category) && (
              <div className="grid grid-cols-2 gap-4">
                <label className="form-field">
                  Quantidade de dias
                  <input
                    type="number"
                    min="1"
                    max="3660"
                    value={form.days}
                    onChange={(e) => setForm({ ...form, days: Number(e.target.value) })}
                  />
                </label>
                <label className="form-field">
                  Data de término
                  <input
                    type="date"
                    min={form.date}
                    value={form.end_date}
                    onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                  />
                </label>
              </div>
            )}
            {form.category === "Pedido de demissão" && (
              <p className="bg-secondary text-muted-foreground text-xs p-3 rounded-md">
                A partir de {dateLabel(form.date)}, a pessoa aparece em cinza como PD e deixa de contar
                nas pessoas trabalhando e na cobertura dos eventos.
              </p>
            )}
            <label className="form-field">
              Observação
              <textarea
                rows={3}
                value={form.notes}
                maxLength={2000}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Informações do registro"
              />
            </label>
            <div className="flex justify-between gap-2 pt-2">
              {form.id && manager ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    if (form.id && window.confirm("Excluir este lançamento?"))
                      mutation.mutate(
                        { kind: "delete", id: form.id },
                        {
                          onSuccess: () => {
                            setEntryOpen(false);
                            toast.success("Lançamento excluído.");
                          },
                        },
                      );
                  }}
                >
                  <Trash2 />
                  Excluir
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setEntryOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={mutation.isPending}>
                  {mutation.isPending ? "Salvando..." : "Salvar lançamento"}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={generateOpen} onOpenChange={setGenerateOpen}>
        <DialogContent className="bg-card max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogTitle>
            {schedule?.month === nextMonth && schedule.status === "Rascunho"
              ? "Adicionar evento ao rascunho"
              : "Criar escala mensal"}
          </DialogTitle>
          <DialogDescription>
            {schedule?.month === nextMonth && schedule.status === "Rascunho"
              ? "O rascunho será recalculado com todos os eventos; revise as alterações depois."
              : "Nova escala em rascunho, sem substituir meses existentes."}
          </DialogDescription>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                if (schedule?.month === nextMonth && schedule.status === "Rascunho") {
                  if (!eventList.length) {
                    toast.error("Adicione ao menos um dia de evento.");
                    return;
                  }
                  await mutation.mutateAsync({
                    kind: "add_events",
                    id: schedule.id,
                    events: eventList,
                  });
                } else {
                  await mutation.mutateAsync({
                    kind: "generate",
                    month: nextMonth,
                    events: eventList,
                  });
                }
                setGenerateOpen(false);
                setEventList([]);
                updateSearch({ month: nextMonth });
                toast.success("Rascunho salvo. Revise os alertas da escala.");
              } catch {}
            }}
            className="space-y-4"
          >
            <label className="form-field">
              Mês da nova escala
              <input
                type="month"
                required
                value={nextMonth}
                onChange={(e) => {
                  setNextMonth(e.target.value);
                  setEventDraft(emptyEvent(e.target.value));
                  setEventList([]);
                }}
              />
            </label>
            <div className="border border-border rounded-md p-3 space-y-3">
              <div>
                <h3 className="section-title">Dias de evento ou maior movimento</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Opcional: garanta pessoas no setor ou nomes específicos, como em 22/01.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="form-field">
                  Data do evento
                  <input
                    type="date"
                    aria-label="Data do evento"
                    value={eventDraft.event_date}
                    min={`${nextMonth}-01`}
                    max={`${nextMonth}-${String(new Date(Number(nextMonth.slice(0, 4)), Number(nextMonth.slice(5)), 0).getDate()).padStart(2, "0")}`}
                    onChange={(e) =>
                      setEventDraft({ ...eventDraft, event_date: e.target.value })
                    }
                  />
                </label>
                <label className="form-field">
                  Setor com cobertura mínima
                  <select
                    aria-label="Setor do evento"
                    value={eventDraft.sector}
                    onChange={(e) => setEventDraft({ ...eventDraft, sector: e.target.value })}
                  >
                    {Array.from(new Set(employees.map((employee) => employee.sector))).map(
                      (sector) => (
                        <option key={sector}>{sector}</option>
                      ),
                    )}
                  </select>
                </label>
              </div>
              <label className="form-field">
                Quantidade mínima trabalhando no setor
                <input
                  type="number"
                  aria-label="Quantidade mínima no evento"
                  min={0}
                  max={55}
                  value={eventDraft.min_workers}
                  onChange={(e) =>
                    setEventDraft({ ...eventDraft, min_workers: Number(e.target.value) })
                  }
                />
              </label>
              <label className="form-field">
                Pessoas obrigatórias nesse dia
                <select
                  multiple
                  size={4}
                  aria-label="Pessoas obrigatórias no evento"
                  value={eventDraft.employee_ids}
                  onChange={(e) =>
                    setEventDraft({
                      ...eventDraft,
                      employee_ids: Array.from(e.target.selectedOptions, (option) => option.value),
                    })
                  }
                >
                  {employees
                    .filter((employee) => employee.active && !employee.vacancy)
                    .map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.name} · {employee.sector} · {employee.regime}
                      </option>
                    ))}
                </select>
              </label>
              <label className="form-field">
                Observação
                <input
                  aria-label="Observação do evento"
                  maxLength={500}
                  placeholder="Ex.: evento no salão"
                  value={eventDraft.notes}
                  onChange={(e) => setEventDraft({ ...eventDraft, notes: e.target.value })}
                />
              </label>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  if (!eventDraft.event_date) {
                    toast.error("Informe a data do evento.");
                    return;
                  }
                  if (!eventDraft.event_date.startsWith(nextMonth)) {
                    toast.error("A data deve pertencer ao mês da nova escala.");
                    return;
                  }
                  if (eventDraft.min_workers === 0 && eventDraft.employee_ids.length === 0) {
                    toast.error("Defina uma quantidade mínima ou escolha uma pessoa obrigatória.");
                    return;
                  }
                  setEventList([...eventList, eventDraft]);
                  setEventDraft(emptyEvent(nextMonth));
                }}
              >
                <Plus />
                Adicionar dia de movimento
              </Button>
              {eventList.map((event, index) => (
                <div
                  key={`${event.event_date}-${event.sector}-${index}`}
                  className="flex items-start justify-between gap-3 bg-secondary rounded-md p-3 text-xs"
                >
                  <div>
                    <b>
                      {dateLabel(event.event_date)} · {event.sector}
                    </b>
                    <p className="text-muted-foreground mt-1">
                      {event.min_workers > 0 && `Mínimo: ${event.min_workers}. `}
                      {event.employee_ids.length > 0 &&
                        `Obrigatórios: ${event.employee_ids
                          .map((id) => employees.find((employee) => employee.id === id)?.name)
                          .filter(Boolean)
                          .join(", ")}. `}
                      {event.notes}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Remover evento de ${dateLabel(event.event_date)}`}
                    onClick={() => setEventList(eventList.filter((_, i) => i !== index))}
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
            </div>
            <div className="bg-warning-soft text-warning text-xs p-3 rounded-md">
              No 5x2, o rascunho limita o trabalho a 5 dias seguidos, mantém 2 folgas por semana e
              evita folgas consecutivas. O 12x36 permanece alternado. Conflitos ficam nos alertas.
            </div>
            <Button type="submit" disabled={mutation.isPending} className="w-full">
              <CalendarDays />
              {mutation.isPending
                ? "Salvando..."
                : schedule?.month === nextMonth && schedule.status === "Rascunho"
                  ? "Recalcular rascunho"
                  : "Criar rascunho"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!shift}
        onOpenChange={(open) => {
          if (!open) setShift(null);
        }}
      >
        <DialogContent className="bg-card">
          <DialogTitle>Alterar dia da escala</DialogTitle>
          <DialogDescription>
            {shift ? shortName(shift.employee.name) : ""} · dia {(shift?.day || 0) + 1} · {monthLabel(month)}
          </DialogDescription>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["T", "Trabalha"],
              ["F", "Folga"],
              ["FÉR", "Férias"],
              ["–", "Não escalado"],
            ].map(([v, label]) => (
              <Button
                key={v}
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => {
                  if (!shift || !schedule || !v) return;
                  mutation.mutate(
                    {
                      kind: "shift",
                      id: schedule.id,
                      employee: shift.employee.id,
                      day: shift.day,
                      shift: v as "T" | "F" | "FÉR" | "–",
                    },
                    {
                      onSuccess: () => {
                        setShift(null);
                        toast.success("Escala atualizada.");
                      },
                    },
                  );
                }}
              >
                {v} · {label}
              </Button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Faltas e afastamentos registrados aparecem na escala e na impressão sem apagar o
            planejamento.
          </p>
        </DialogContent>
      </Dialog>
      <Dialog open={teamOpen} onOpenChange={setTeamOpen}>
        <DialogContent className="bg-card max-h-[90vh] overflow-y-auto">
          <DialogTitle>{person ? "Editar colaborador" : "Adicionar colaborador"}</DialogTitle>
          <DialogDescription>Cadastro oficial de horários e setor</DialogDescription>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const payload = mutationSchema.safeParse({
                kind: "employee",
                ...(person ? { id: person.id } : {}),
                name: f.get("name"),
                job: f.get("job"),
                sector: f.get("sector"),
                regime: f.get("regime"),
                start_time: f.get("start_time"),
                end_time: f.get("end_time"),
                lunch_time: f.get("lunch_time"),
                active: f.get("active") === "on",
                vacancy: f.get("vacancy") === "on",
              });
              if (!payload.success) {
                toast.error(payload.error.issues[0]?.message || "Confira o cadastro.");
                return;
              }
              try {
                await mutation.mutateAsync(payload.data);
                setTeamOpen(false);
                toast.success("Cadastro salvo.");
              } catch {}
            }}
          >
            <label className="form-field">
              Nome
              <input name="name" required maxLength={120} defaultValue={person?.name || ""} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="form-field">
                Função
                <input name="job" required defaultValue={person?.job || ""} />
              </label>
              <label className="form-field">
                Setor
                <select name="sector" defaultValue={person?.sector || "Atendimento"}>
                  {[...new Set(employees.map((e) => e.sector))].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="form-field">
                Regime
                <select name="regime" defaultValue={person?.regime || "5x2"}>
                  <option>5x2</option>
                  <option>6x1</option>
                  <option>12x36</option>
                </select>
              </label>
              <label className="form-field">
                Almoço
                <input
                  name="lunch_time"
                  required
                  defaultValue={person?.lunch_time || "10:00"}
                  placeholder="10:00 ou —"
                />
              </label>
              <label className="form-field">
                Entrada
                <input
                  name="start_time"
                  type="time"
                  required
                  defaultValue={person?.start_time || "07:00"}
                />
              </label>
              <label className="form-field">
                Saída
                <input
                  name="end_time"
                  type="time"
                  required
                  defaultValue={person?.end_time || "16:24"}
                />
              </label>
            </div>
            <div className="flex gap-5 text-xs">
              <label>
                <input name="active" type="checkbox" defaultChecked={person?.active ?? true} />{" "}
                Ativo
              </label>
              <label>
                <input name="vacancy" type="checkbox" defaultChecked={person?.vacancy ?? false} />{" "}
                Vaga em aberto
              </label>
            </div>
            <Button type="submit" disabled={mutation.isPending} className="w-full">
              Salvar cadastro
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
