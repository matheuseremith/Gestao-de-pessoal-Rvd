import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { businesses, MEAL_VALUE, type Meal, type Sale } from "./rvd-extra";

const monthSchema = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/);
const dateSchema = z
  .string()
  .regex(/^20\d{2}-\d{2}-\d{2}$/)
  .refine(
    (v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v,
    "Data inválida",
  );

export const getExtraData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ month: monthSchema }).parse(v))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: role, error: roleError } = await db.rpc("claim_access");
    if (roleError) throw new Error(roleError.message);
    if (!role) throw new Error("Seu e-mail ainda não foi autorizado pelo gerente.");
    const [year, month] = data.month.split("-").map(Number);
    const last = new Date(Date.UTC(year || 2026, month || 1, 0)).toISOString().slice(0, 10);
    const [meals, sales] = await Promise.all([
      db
        .from("internal_meals")
        .select("*")
        .gte("date", `${data.month}-01`)
        .lte("date", last)
        .order("date", { ascending: false }),
      db
        .from("convenience_sales")
        .select("*")
        .gte("date", `${data.month}-01`)
        .lte("date", last)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);
    if (meals.error) throw new Error(meals.error.message);
    if (sales.error) throw new Error(sales.error.message);
    return {
      role,
      userId: context.userId,
      meals: (meals.data || []).map((m) => ({
        id: m.id,
        date: m.date,
        business: z.enum(businesses).parse(m.business),
        quantity: Number(m.quantity),
        unit_value: Number(m.unit_value),
      })) as Meal[],
      sales: (sales.data || []).map((s) => ({
        id: s.id,
        date: s.date,
        item: s.item,
        quantity: Number(s.quantity),
        amount: Number(s.amount),
        notes: s.notes,
        created_by: s.created_by,
      })) as Sale[],
    };
  });

export const extraMutation = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("meal"),
    date: dateSchema,
    business: z.enum(businesses),
    quantity: z.number().int().min(0).max(100000),
  }),
  z.object({ kind: z.literal("meal_delete"), id: z.string().uuid() }),
  z.object({
    kind: z.literal("sale"),
    id: z.string().uuid().optional(),
    date: dateSchema,
    item: z.string().trim().min(1, "Informe o item").max(150),
    quantity: z.number().min(0).max(999999),
    amount: z.number().min(0).max(999999999),
    notes: z.string().trim().max(500),
  }),
  z.object({ kind: z.literal("sale_delete"), id: z.string().uuid() }),
]);
export type ExtraMutation = z.infer<typeof extraMutation>;

export const mutateExtra = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => extraMutation.parse(v))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: role, error: roleError } = await db.rpc("claim_access");
    if (roleError || !role) throw new Error("Acesso não autorizado.");
    if ((data.kind === "meal_delete" || data.kind === "sale_delete") && role !== "manager")
      throw new Error("Só o gerente pode excluir lançamentos.");
    if (data.kind === "meal") {
      const result = await db
        .from("internal_meals")
        .upsert(
          {
            date: data.date,
            business: data.business,
            quantity: data.quantity,
            unit_value: MEAL_VALUE,
            created_by: context.userId,
          },
          { onConflict: "date,business" },
        )
        .select("id")
        .single();
      if (result.error) throw new Error(result.error.message);
    } else if (data.kind === "meal_delete") {
      const result = await db.from("internal_meals").delete().eq("id", data.id).select("id").single();
      if (result.error) throw new Error(result.error.message);
    } else if (data.kind === "sale") {
      const { kind: _kind, id, ...fields } = data;
      const result = id
        ? await db.from("convenience_sales").update(fields).eq("id", id).select("id").single()
        : await db
            .from("convenience_sales")
            .insert({ ...fields, created_by: context.userId })
            .select("id")
            .single();
      if (result.error) throw new Error(result.error.message);
    } else {
      const result = await db
        .from("convenience_sales")
        .delete()
        .eq("id", data.id)
        .select("id")
        .single();
      if (result.error) throw new Error(result.error.message);
    }
    return { success: true };
  });
