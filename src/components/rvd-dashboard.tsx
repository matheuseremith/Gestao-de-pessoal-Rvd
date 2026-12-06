import { Link } from "@tanstack/react-router";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Users,
  UserX,
  Clock3,
  Flame,
  ArrowUpRight,
  CalendarDays,
  ClipboardCheck,
  FileHeart,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  indicators,
  money,
  quantityLabel,
  dateLabel,
  effectiveShift,
  shortName,
  scheduleAlerts,
  type Employee,
  type Entry,
  type Schedule,
} from "@/lib/rvd";
import { EntriesTable } from "./rvd-entries-table";
type Props = {
  employees: Employee[];
  entries: Entry[];
  scheduleEntries?: Entry[];
  schedule: Schedule | undefined;
  month: string;
  onNew: () => void;
  onEdit: (entry: Entry) => void;
  onReview: (entry: Entry, review: "Conferido" | "Corrigir") => void;
  manager: boolean;
  locked?: boolean;
};
export function Dashboard({
  employees,
  entries,
  scheduleEntries = entries,
  schedule,
  month,
  onNew,
  onEdit,
  onReview,
  manager,
  locked = false,
}: Props) {
  const stats = indicators(entries);
  const active = employees.filter((e) => e.active && !e.vacancy);
  const sectors = [...new Set(active.map((e) => e.sector))];
  const chart = Array.from(
    {
      length: schedule
        ? new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate()
        : 31,
    },
    (_, i) => ({
      day: String(i + 1).padStart(2, "0"),
      work: employees.filter((e) => {
        if (!e.active || e.vacancy || !schedule) return false;
        const iso = `${month}-${String(i + 1).padStart(2, "0")}`;
        return effectiveShift(e.id, iso, schedule.cells[e.id]?.[i] || "–", scheduleEntries) === "T";
      }).length,
    }),
  );
  const groups = sectors.map((s) => ({
    name: s,
    value: active.filter((e) => e.sector === s).length,
  }));
  const colors = [
    "var(--primary)",
    "var(--info)",
    "var(--warning)",
    "var(--chart-2)",
    "var(--chart-3)",
    "var(--chart-4)",
    "var(--muted-foreground)",
    "var(--chart-5)",
  ];
  const alerts = scheduleAlerts(employees, schedule, [], scheduleEntries);
  const selectedDay = month === "2026-12" ? 3 : 1;
  const selectedDate = `${month}-${String(selectedDay).padStart(2, "0")}`;
  const working = employees.filter(
    (e) =>
      e.active &&
      !e.vacancy &&
      effectiveShift(e.id, selectedDate, schedule?.cells[e.id]?.[selectedDay - 1] || "–", scheduleEntries) ===
        "T",
  );
  const cards = [
    {
      title: "Colaboradores ativos",
      value: locked ? "—" : active.length,
      foot: `Limite do quadro: 55 pessoas`,
      icon: Users,
      tone: "",
    },
    {
      title: "Faltas no mês",
      value: locked ? "—" : stats.absences,
      foot: `${stats.certificates} atestados · ${stats.days} dias`,
      icon: UserX,
      tone: "warning",
    },
    {
      title: "Extras no mês",
      value: locked ? "—" : money(stats.extras),
      foot: `${entries.filter((e) => e.category === "Extra").length} lançamentos de extras`,
      icon: Clock3,
      tone: "info",
    },
    {
      title: "Gás no mês",
      value: locked ? "—" : money(stats.gas),
      foot: `${quantityLabel(stats.gas_kg)} kg · ${entries.filter((e) => e.category === "Gás").length} abastecimentos`,
      icon: Flame,
      tone: "warning",
    },
  ];
  return (
    <div className="space-y-6">
      {locked && (
        <div className="border border-border bg-card rounded-md p-4 flex flex-wrap gap-3 items-center justify-between">
          <div className="flex items-center gap-3 text-sm">
            <ShieldCheck className="text-primary" size={19} />
            Entre com seu e-mail autorizado para consultar a equipe.
          </div>
          <Button asChild size="sm">
            <Link to="/auth">
              Acessar painel <ArrowRight />
            </Link>
          </Button>
        </div>
      )}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div className="panel metric" key={c.title}>
            <div className="flex justify-between items-center">
              <span className="text-xs font-medium text-muted-foreground">{c.title}</span>
              <span className={`metric-icon ${c.tone}`}>
                <c.icon size={18} />
              </span>
            </div>
            <div className="metric-number">{c.value}</div>
            <div className="text-[10px] text-muted-foreground mt-2 flex items-center gap-1.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary" />
              {c.foot}
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap justify-between gap-y-3 border border-border bg-card rounded-md px-5 py-4 text-xs">
        <span className="flex items-center gap-2">
          <FileHeart size={15} className="text-info" />
          <b>{stats.certificates}</b> atestados <span className="text-border mx-2">|</span>
          <b>{stats.declarations}</b> declarações
        </span>
        <span className="text-muted-foreground">
          Licença-maternidade{" "}
          <b className="text-foreground ml-2">
            {entries.filter((e) => e.category === "Licença-maternidade").length}
          </b>
        </span>
        <span className="text-muted-foreground">
          Afastamento INSS{" "}
          <b className="text-foreground ml-2">
            {entries.filter((e) => e.category === "Afastamento INSS").length}
          </b>
        </span>
        <span className="text-muted-foreground">
          Desligamentos <b className="text-foreground ml-2">{stats.departures}</b>
        </span>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-[1.7fr_1fr] gap-5">
        <section className="panel p-5">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="section-title">Cobertura da escala</h2>
              <p className="text-[11px] text-muted-foreground mt-1">
                Colaboradores previstos por dia
              </p>
            </div>
            <span className="soft-tag">
              <span className="w-1.5 h-1.5 bg-primary rounded-full" /> Trabalhando
            </span>
          </div>
          <div className="h-[218px] mt-5">
            {!locked && schedule ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chart} margin={{ left: -23, right: 8, top: 5, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="3 4" />
                  <XAxis
                    dataKey="day"
                    tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    interval={4}
                  />
                  <YAxis
                    tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: 6,
                      fontSize: 12,
                    }}
                    formatter={(v) => [v, "Trabalhando"]}
                    labelFormatter={(v) => `Dia ${v}`}
                  />
                  <Area
                    type="monotone"
                    dataKey="work"
                    stroke="var(--primary)"
                    strokeWidth={2.3}
                    fill="var(--accent)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state h-full flex flex-col justify-center">
                <CalendarDays size={30} />
                {locked ? "Escala protegida" : "Nenhuma escala neste mês"}
              </div>
            )}
          </div>
          <div className="flex justify-between text-[10px] text-muted-foreground border-t border-border pt-3 mt-1">
            <span>
              {schedule?.status === "Definitiva"
                ? "Escala definitiva de dezembro"
                : schedule?.status === "Importada"
                  ? "Escala de dezembro importada"
                  : "Planejamento mensal"}
            </span>
            <Button asChild variant="link" className="h-auto p-0 text-[10px]">
              <Link to="/escala" search={{ month }}>
                Ver escala <ArrowRight size={12} />
              </Link>
            </Button>
          </div>
        </section>
        <section className="panel p-5">
          <div className="flex justify-between">
            <div>
              <h2 className="section-title">Equipe por setor</h2>
              <p className="text-[11px] text-muted-foreground mt-1">Distribuição do quadro atual</p>
            </div>
            <Users size={17} className="text-muted-foreground" />
          </div>
          <div className="h-[163px] relative mt-1">
            {groups.length ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={groups}
                      dataKey="value"
                      innerRadius={51}
                      outerRadius={68}
                      paddingAngle={3}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {groups.map((g, i) => (
                        <Cell key={g.name} fill={colors[i % colors.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: "var(--card)",
                        borderColor: "var(--border)",
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 pointer-events-none flex flex-col justify-center items-center">
                  <b className="text-2xl">{active.length}</b>
                  <span className="text-[9px] text-muted-foreground">colaboradores</span>
                </div>
              </>
            ) : (
              <div className="empty-state">
                <Users size={30} />
                Dados da equipe protegidos
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-1">
            {groups.map((g, i) => (
              <div key={g.name} className="flex items-center justify-between text-[10px] gap-1">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <svg width="6" height="6" aria-hidden="true">
                    <circle cx="3" cy="3" r="3" fill={colors[i % colors.length]} />
                  </svg>
                  {g.name}
                </span>
                <b>{g.value}</b>
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="panel overflow-hidden">
        <div className="p-5 flex justify-between items-center">
          <div>
            <h2 className="section-title">Últimos lançamentos</h2>
            <p className="text-[11px] text-muted-foreground mt-1">Ocorrências e custos do mês</p>
          </div>
          <Button asChild variant="link" className="text-xs p-0 h-auto">
            <Link to="/lancamentos" search={{ month }}>
              Ver todos <ArrowRight />
            </Link>
          </Button>
        </div>
        {entries.length ? (
          <EntriesTable
            entries={entries.slice(0, 5)}
            employees={employees}
            onEdit={onEdit}
            onReview={onReview}
            manager={manager}
          />
        ) : (
          <div className="empty-state border-t border-border">
            <ClipboardCheck size={28} />
            <p className="font-medium text-foreground">Nenhum lançamento no mês</p>
            <p className="mt-1">Os registros de dezembro ainda não foram enviados.</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={onNew}>
              Novo lançamento <ArrowUpRight />
            </Button>
          </div>
        )}
      </section>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="panel p-5">
          <div className="flex justify-between mb-4">
            <h2 className="section-title">
              Na escala · {dateLabel(`${month}-${String(selectedDay).padStart(2, "0")}`)}
            </h2>
            <span className="soft-tag">{working.length} previstos</span>
          </div>
          <div className="space-y-3">
            {working.slice(0, 4).map((e) => (
              <div className="flex items-center justify-between" key={e.id}>
                <div className="flex items-center gap-3">
                  <span className="avatar-small">
                    {shortName(e.name)
                      .split(" ")
                      .map((s) => s[0])
                      .slice(0, 2)
                      .join("")}
                  </span>
                  <div>
                    <p className="text-xs font-medium">{shortName(e.name)}</p>
                    <p className="text-[10px] text-muted-foreground">{e.sector}</p>
                  </div>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {e.start_time} – {e.end_time}
                </span>
              </div>
            ))}
            {!working.length && (
              <p className="text-xs text-muted-foreground py-5">
                {locked
                  ? "Entre para visualizar os horários."
                  : "Sem colaboradores previstos neste dia."}
              </p>
            )}
          </div>
        </section>
        <section className="panel p-5">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Atenção à equipe</h2>
            <span className="soft-tag pending">{stats.pending + alerts.length} pendências</span>
          </div>
          <div className="mt-5 space-y-4">
            <div className="flex gap-3">
              <ClipboardCheck size={17} className="text-warning shrink-0" />
              <div>
                <p className="text-xs font-medium">
                  {stats.pending} lançamentos aguardando conferência
                </p>
                <p className="text-[10px] text-muted-foreground mt-1">Conferência do gerente</p>
              </div>
            </div>
            <div className="flex gap-3">
              <CalendarDays size={17} className="text-info shrink-0" />
              <div>
                <p className="text-xs font-medium">{alerts.length} alertas na escala</p>
                <p className="text-[10px] text-muted-foreground mt-1">
                  Folgas coincidentes e dias consecutivos
                </p>
              </div>
            </div>
            <Button asChild variant="link" className="p-0 h-auto text-xs">
              <Link to="/escala" search={{ month }}>
                Conferir escala <ArrowRight />
              </Link>
            </Button>
          </div>
        </section>
      </div>
      <footer className="flex flex-wrap justify-between gap-2 text-[10px] text-muted-foreground pt-1">
        <span>Rio Verde · Gestão de pessoas</span>
        <span>Fonte: escala enviada de dezembro/2026</span>
      </footer>
    </div>
  );
}
