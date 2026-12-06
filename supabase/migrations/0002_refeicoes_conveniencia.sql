-- Refeição interna (quantidade por negócio, por dia) e vendas da conveniência

CREATE TABLE public.internal_meals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  business text NOT NULL CHECK (business IN ('Posto','Restaurante','Peças e Acessórios','Conveniência','Bordados','Montagem','Condomínio','PGE')),
  quantity integer NOT NULL CHECK (quantity >= 0 AND quantity <= 100000),
  unit_value numeric(8,2) NOT NULL DEFAULT 16.70 CHECK (unit_value >= 0),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (date, business)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.internal_meals TO authenticated;
GRANT ALL ON public.internal_meals TO service_role;
ALTER TABLE public.internal_meals ENABLE ROW LEVEL SECURITY;
CREATE POLICY meals_read ON public.internal_meals FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant'));
CREATE POLICY meals_insert ON public.internal_meals FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant'));
CREATE POLICY meals_update ON public.internal_meals FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant'))
  WITH CHECK (public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant'));
CREATE POLICY meals_delete ON public.internal_meals FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'manager'));
CREATE INDEX internal_meals_date_idx ON public.internal_meals(date);

CREATE TABLE public.convenience_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  item text NOT NULL CHECK (length(item) BETWEEN 1 AND 150),
  quantity numeric(12,3) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 500),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.convenience_sales TO authenticated;
GRANT ALL ON public.convenience_sales TO service_role;
ALTER TABLE public.convenience_sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY sales_read ON public.convenience_sales FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant'));
CREATE POLICY sales_insert ON public.convenience_sales FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant'));
CREATE POLICY sales_update ON public.convenience_sales FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'manager') OR (public.has_role(auth.uid(),'assistant') AND created_by = auth.uid()))
  WITH CHECK (public.has_role(auth.uid(),'manager') OR (public.has_role(auth.uid(),'assistant') AND created_by = auth.uid()));
CREATE POLICY sales_delete ON public.convenience_sales FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'manager'));
CREATE INDEX convenience_sales_date_idx ON public.convenience_sales(date);
