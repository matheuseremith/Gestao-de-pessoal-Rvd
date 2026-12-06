import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  categories,
  declarationOutcomes,
  generateDraft,
  canPerform,
  type Employee,
  type Entry,
  type Schedule,
  type ScheduleEvent,
} from "./rvd";
import type { Json } from "@/integrations/supabase/types";

const monthSchema = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/);
const dateSchema = z
  .string()
  .regex(/^20\d{2}-\d{2}-\d{2}$/)
  .refine(
    (v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v,
    "Data inválida",
  );
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
function rulesArray(value: Json): (string | number | null)[] {
  if (!value || typeof value !== "object") return Array(30).fill(null);
  return Array.from({ length: 30 }, (_, i) => {
    const v = Array.isArray(value) ? value[i] : value[String(i)];
    return typeof v === "string" || typeof v === "number" ? v : null;
  });
}
export const getRvdData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ month: monthSchema }).parse(v))
  .handler(async ({ data, context }) => {
    const { data: role, error: roleError } = await context.supabase.rpc("claim_access");
    if (roleError) throw new Error(roleError.message);
    if (!role) throw new Error("Seu e-mail ainda não foi autorizado pelo gerente.");
    const [year, month] = data.month.split("-").map(Number);
    if (!year || !month) throw new Error("Mês inválido");
    const last = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    const [team, calendar, eventRows, invites] = await Promise.all([
      context.supabase.from("employees").select("*").order("name"),
      context.supabase.from("schedules").select("*").order("month"),
      context.supabase
        .from("schedule_events")
        .select("*")
        .gte("event_date", `${data.month}-01`)
        .lte("event_date", last)
        .order("event_date"),
      role === "manager"
        ? context.supabase.from("access_invites").select("*").order("created_at")
        : Promise.resolve({ data: [], error: null }),
    ]);
    for (const result of [team, calendar, eventRows, invites])
      if (result.error) throw new Error(result.error.message);
    const entries: Entry[] = [];
    for (let offset = 0; ; offset += 1000) {
      const result = await context.supabase
        .from("entries")
        .select("*")
        .lte("date", last)
        .or(
          `date.gte.${data.month}-01,end_date.gte.${data.month}-01,category.eq.Desligamento,category.eq.Pedido de demissão`,
        )
        .order("date", { ascending: false })
        .range(offset, offset + 999);
      if (result.error) throw new Error(result.error.message);
      entries.push(
        ...(result.data || []).map((e) => ({
          ...e,
          category: z.enum(categories).parse(e.category),
          declaration_outcome: z
            .union([z.literal(""), z.enum(declarationOutcomes)])
            .parse(e.declaration_outcome),
        })),
      );
      if ((result.data?.length || 0) < 1000) break;
    }
    const employees: Employee[] = (team.data || []).map((e) => ({
      ...e,
      rules: rulesArray(e.rules),
    }));
    const schedules: Schedule[] = (calendar.data || []).map((s) => ({
      ...s,
      cells: z.record(z.string(), z.array(z.string())).parse(s.cells),
    }));
    const events: ScheduleEvent[] = (eventRows.data || []).map((event) => ({
      ...event,
      employee_ids: z.array(z.string().uuid()).parse(event.employee_ids),
    }));
    return {
      role,
      employees,
      entries,
      schedules,
      events,
      invites: invites.data || [],
      email: typeof context.claims["email"] === "string" ? context.claims["email"] : "",
    };
  });

const entryInput = z
  .object({
    kind: z.literal("entry"),
    id: z.string().uuid().optional(),
    date: dateSchema,
    employee_id: z.string().uuid().nullable(),
    category: z.enum(categories),
    days: z.number().int().min(0).max(3660),
    amount: z.number().min(0).max(999999999),
    notes: z.string().trim().max(2000),
    end_date: dateSchema.nullable(),
    quantity_kg: z.number().min(0).max(999999999).default(0),
    declaration_hours: z.number().min(0).max(999).default(0),
    declaration_outcome: z
      .union([z.literal(""), z.enum(declarationOutcomes)])
      .default(""),
  })
  .refine((v) => v.category === "Gás" || v.employee_id !== null, "Selecione um colaborador")
  .refine((v) => !v.end_date || v.end_date >= v.date, "A data final deve ser posterior à inicial")
  .refine((v) => v.category !== "Gás" || v.quantity_kg > 0, "Informe a quantidade de gás em kg")
  .refine(
    (v) => v.category !== "Declaração" || v.declaration_hours > 0,
    "Informe a quantidade de horas da declaração",
  )
  .refine(
    (v) => v.category !== "Declaração" || v.declaration_outcome !== "",
    "Informe o que aconteceu com o colaborador",
  );
const scheduleEventInput = z.object({
  event_date: dateSchema,
  sector: z.string().trim().min(1).max(100),
  min_workers: z.number().int().min(0).max(55),
  employee_ids: z.array(z.string().uuid()).max(55),
  notes: z.string().trim().max(500),
});
export const mutationSchema = z.discriminatedUnion("kind", [
  entryInput,
  z.object({
    kind: z.literal("review"),
    id: z.string().uuid(),
    review: z.enum(["Conferido", "Corrigir"]),
  }),
  z.object({ kind: z.literal("delete"), id: z.string().uuid() }),
  z.object({
    kind: z.literal("shift"),
    id: z.string().uuid(),
    employee: z.string().uuid(),
    day: z.number().int().min(0).max(30),
    shift: z.enum(["T", "F", "FÉR", "–"]),
  }),
  z.object({
    kind: z.literal("generate"),
    month: monthSchema,
    events: z.array(scheduleEventInput).max(20).default([]),
  }),
  z.object({
    kind: z.literal("add_events"),
    id: z.string().uuid(),
    events: z.array(scheduleEventInput).min(1).max(20),
  }),
  z.object({ kind: z.literal("invite"), email: z.email().max(255) }),
  z.object({
    kind: z.literal("employee"),
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1).max(120),
    job: z.string().trim().min(1).max(100),
    sector: z.string().trim().min(1).max(100),
    regime: z.enum(["5x2", "6x1", "12x36"]),
    start_time: timeSchema,
    end_time: timeSchema,
    lunch_time: z.union([timeSchema, z.literal("—")]),
    active: z.boolean(),
    vacancy: z.boolean(),
  }),
]);
export type RvdMutation = z.infer<typeof mutationSchema>;
export const mutateRvd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => mutationSchema.parse(v))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: role, error: roleError } = await db.rpc("claim_access");
    if (roleError || !role) throw new Error("Acesso não autorizado.");
    if (!canPerform(role, data.kind)) throw new Error("Esta alteração precisa do gerente.");
    if (data.kind === "entry") {
      const { kind: _kind, id, ...fields } = data;
      const result = id
        ? await db
            .from("entries")
            .update({ ...fields, review: "" })
            .eq("id", id)
            .select("id")
            .single()
        : await db
            .from("entries")
            .insert({ ...fields, created_by: context.userId })
            .select("id")
            .single();
      if (result.error) throw new Error(result.error.message);
    } else if (data.kind === "review") {
      const result = await db
        .from("entries")
        .update({ review: data.review })
        .eq("id", data.id)
        .select("id")
        .single();
      if (result.error) throw new Error(result.error.message);
    } else if (data.kind === "delete") {
      const result = await db.from("entries").delete().eq("id", data.id).select("id").single();
      if (result.error) throw new Error(result.error.message);
    } else if (data.kind === "shift") {
      const result = await db.rpc("set_shift", {
        schedule_id: data.id,
        employee: data.employee,
        day_index: data.day,
        shift: data.shift,
      });
      if (result.error) throw new Error(result.error.message);
    } else if (data.kind === "generate") {
      const [teamResult, resignationResult] = await Promise.all([
        db.from("employees").select("*"),
        db.from("entries").select("*").eq("category", "Pedido de demissão"),
      ]);
      if (teamResult.error) throw new Error(teamResult.error.message);
      if (resignationResult.error) throw new Error(resignationResult.error.message);
      const employees: Employee[] = (teamResult.data || []).map((e) => ({
        ...e,
        rules: rulesArray(e.rules),
      }));
      const resignations: Entry[] = (resignationResult.data || []).map((e) => ({
        ...e,
        category: z.enum(categories).parse(e.category),
        declaration_outcome: z
          .union([z.literal(""), z.enum(declarationOutcomes)])
          .parse(e.declaration_outcome),
      }));
      if (data.events.some((event) => !event.event_date.startsWith(data.month)))
        throw new Error("Todos os eventos devem pertencer ao mês da nova escala.");
      const result = await db.rpc("create_schedule_draft", {
        _month: data.month,
        _cells: generateDraft(employees, data.month, data.events, resignations),
        _events: data.events,
      });
      if (result.error)
        throw new Error(
          result.error.code === "23505"
            ? "Este mês já possui uma escala. A escala existente foi preservada."
            : result.error.message,
        );
    } else if (data.kind === "add_events") {
      const { data: schedule, error: scheduleError } = await db
        .from("schedules")
        .select("*")
        .eq("id", data.id)
        .single();
      if (scheduleError) throw new Error(scheduleError.message);
      if (schedule.status !== "Rascunho") throw new Error("Somente rascunhos podem receber eventos.");
      if (data.events.some((event) => !event.event_date.startsWith(schedule.month)))
        throw new Error("Todos os eventos devem pertencer ao mês do rascunho.");
      const [teamResult, eventResult, resignationResult] = await Promise.all([
        db.from("employees").select("*"),
        db.from("schedule_events").select("*").eq("schedule_id", schedule.id),
        db.from("entries").select("*").eq("category", "Pedido de demissão"),
      ]);
      if (teamResult.error) throw new Error(teamResult.error.message);
      if (eventResult.error) throw new Error(eventResult.error.message);
      if (resignationResult.error) throw new Error(resignationResult.error.message);
      const employees: Employee[] = (teamResult.data || []).map((e) => ({
        ...e,
        rules: rulesArray(e.rules),
      }));
      const existing = (eventResult.data || []).map((event) => ({
        event_date: event.event_date,
        sector: event.sector,
        min_workers: event.min_workers,
        employee_ids: z.array(z.string().uuid()).parse(event.employee_ids),
        notes: event.notes,
      }));
      const resignations: Entry[] = (resignationResult.data || []).map((e) => ({
        ...e,
        category: z.enum(categories).parse(e.category),
        declaration_outcome: z
          .union([z.literal(""), z.enum(declarationOutcomes)])
          .parse(e.declaration_outcome),
      }));
      const result = await db.rpc("add_schedule_events", {
        _schedule_id: schedule.id,
        _cells: generateDraft(employees, schedule.month, [...existing, ...data.events], resignations),
        _events: data.events,
      });
      if (result.error) throw new Error(result.error.message);
    } else if (data.kind === "invite") {
      const result = await db
        .from("access_invites")
        .upsert(
          { email: data.email.toLowerCase(), role: "assistant" },
          { onConflict: "email", ignoreDuplicates: true },
        );
      if (result.error) throw new Error(result.error.message);
    } else if (data.kind === "employee") {
      const { kind: _kind, id, ...fields } = data;
      let countQuery = db
        .from("employees")
        .select("id", { count: "exact", head: true })
        .eq("active", true)
        .eq("vacancy", false);
      if (id) countQuery = countQuery.neq("id", id);
      const count = await countQuery;
      if (count.error) throw new Error(count.error.message);
      if (fields.active && !fields.vacancy && (count.count || 0) >= 55)
        throw new Error("O quadro já atingiu o limite de 55 pessoas.");
      const result = id
        ? await db.from("employees").update(fields).eq("id", id).select("id").single()
        : await db.from("employees").insert(fields).select("id").single();
      if (result.error) throw new Error(result.error.message);
    }
    return { success: true };
  });
