-- 0000_rvd_team_schedule_and_access
CREATE TYPE public.app_role AS ENUM ('manager','assistant');
CREATE TABLE public.user_roles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,role public.app_role NOT NULL,UNIQUE(user_id));
GRANT SELECT ON public.user_roles TO authenticated; GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_role ON public.user_roles FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) $$;
REVOKE ALL ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
CREATE TABLE public.access_invites(email text PRIMARY KEY,role public.app_role NOT NULL DEFAULT 'assistant',created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.access_invites TO authenticated; GRANT ALL ON public.access_invites TO service_role;
ALTER TABLE public.access_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY manage_invites ON public.access_invites FOR ALL TO authenticated USING(public.has_role(auth.uid(),'manager')) WITH CHECK(public.has_role(auth.uid(),'manager'));
CREATE FUNCTION public.claim_access() RETURNS public.app_role LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE chosen public.app_role; verified_email text; BEGIN SELECT lower(email) INTO verified_email FROM auth.users WHERE id=auth.uid() AND email_confirmed_at IS NOT NULL; IF verified_email IS NULL THEN RAISE EXCEPTION 'Confirme seu e-mail para acessar'; END IF; SELECT role INTO chosen FROM public.access_invites WHERE email=verified_email; IF chosen IS NOT NULL THEN INSERT INTO public.user_roles(user_id,role) VALUES(auth.uid(),chosen) ON CONFLICT(user_id) DO UPDATE SET role=EXCLUDED.role; END IF; SELECT role INTO chosen FROM public.user_roles WHERE user_id=auth.uid(); RETURN chosen; END $$;
REVOKE ALL ON FUNCTION public.claim_access() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.claim_access() TO authenticated;
CREATE TABLE public.employees(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL CHECK(length(name) BETWEEN 1 AND 120),job text NOT NULL,sector text NOT NULL,regime text NOT NULL DEFAULT '5x2',start_time text NOT NULL DEFAULT '07:00',end_time text NOT NULL DEFAULT '16:24',lunch_time text NOT NULL DEFAULT '10:00',rules jsonb NOT NULL DEFAULT '{}',active boolean NOT NULL DEFAULT true,vacancy boolean NOT NULL DEFAULT false,initial_pattern text NOT NULL DEFAULT '',UNIQUE(name,sector));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.employees TO authenticated; GRANT ALL ON public.employees TO service_role;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
CREATE POLICY team_read ON public.employees FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant'));
CREATE POLICY team_manage ON public.employees FOR ALL TO authenticated USING(public.has_role(auth.uid(),'manager')) WITH CHECK(public.has_role(auth.uid(),'manager'));
CREATE TABLE public.schedules(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),month text NOT NULL UNIQUE CHECK(month ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'),status text NOT NULL DEFAULT 'Rascunho',cells jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE ON public.schedules TO authenticated; GRANT ALL ON public.schedules TO service_role;
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY schedules_read ON public.schedules FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant'));
CREATE POLICY schedules_insert ON public.schedules FOR INSERT TO authenticated WITH CHECK(public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant'));
CREATE POLICY schedules_update ON public.schedules FOR UPDATE TO authenticated USING(public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant')) WITH CHECK(public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant'));
CREATE TABLE public.entries(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),date date NOT NULL,employee_id uuid REFERENCES public.employees(id),category text NOT NULL CHECK(category IN ('Falta','Atestado','Declaração','Extra','Gás','Pedido de demissão','Desligamento','Possível desligamento','Licença-maternidade','Afastamento INSS')),days integer NOT NULL DEFAULT 0 CHECK(days>=0 AND days<=3660),amount numeric(12,2) NOT NULL DEFAULT 0 CHECK(amount>=0),notes text NOT NULL DEFAULT '' CHECK(length(notes)<=2000),review text NOT NULL DEFAULT '' CHECK(review IN ('','Conferido','Corrigir')),end_date date,created_by uuid NOT NULL DEFAULT auth.uid(),created_at timestamptz NOT NULL DEFAULT now(),CHECK(end_date IS NULL OR end_date>=date),CHECK(category='Gás' OR employee_id IS NOT NULL));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.entries TO authenticated; GRANT ALL ON public.entries TO service_role;
ALTER TABLE public.entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY entries_read ON public.entries FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant'));
CREATE POLICY entries_insert ON public.entries FOR INSERT TO authenticated WITH CHECK(created_by=auth.uid() AND review='' AND (public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant')));
CREATE POLICY entries_update ON public.entries FOR UPDATE TO authenticated USING(public.has_role(auth.uid(),'manager') OR (public.has_role(auth.uid(),'assistant') AND created_by=auth.uid() AND review IN ('','Corrigir'))) WITH CHECK(public.has_role(auth.uid(),'manager') OR (public.has_role(auth.uid(),'assistant') AND created_by=auth.uid() AND review=''));
CREATE POLICY entries_delete ON public.entries FOR DELETE TO authenticated USING(public.has_role(auth.uid(),'manager'));
CREATE INDEX entries_date_idx ON public.entries(date); CREATE INDEX entries_employee_idx ON public.entries(employee_id);

-- 0001_atomic_schedule_edits
CREATE FUNCTION public.set_shift(schedule_id uuid,employee uuid,day_index integer,shift text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ BEGIN IF NOT (public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'assistant')) THEN RAISE EXCEPTION 'Acesso não autorizado'; END IF; IF day_index<0 OR day_index>30 OR shift NOT IN ('T','F','FÉR','–') THEN RAISE EXCEPTION 'Dia inválido'; END IF; UPDATE public.schedules SET cells=jsonb_set(cells,ARRAY[employee::text,day_index::text],to_jsonb(shift),false) WHERE id=schedule_id AND jsonb_array_length(cells->employee::text)>day_index; IF NOT FOUND THEN RAISE EXCEPTION 'Escala não encontrada'; END IF; END $$; REVOKE ALL ON FUNCTION public.set_shift(uuid,uuid,integer,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.set_shift(uuid,uuid,integer,text) TO authenticated;

-- 0002_schedule_event_coverage
CREATE TABLE public.schedule_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id uuid NOT NULL REFERENCES public.schedules(id) ON DELETE CASCADE,
  event_date date NOT NULL,
  sector text NOT NULL,
  min_workers integer NOT NULL DEFAULT 0 CHECK (min_workers BETWEEN 0 AND 55),
  employee_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(employee_ids) = 'array'),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);
GRANT SELECT, INSERT ON public.schedule_events TO authenticated;
GRANT ALL ON public.schedule_events TO service_role;
ALTER TABLE public.schedule_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Team can read schedule events"
ON public.schedule_events FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'assistant'));
CREATE POLICY "Team can create schedule events"
ON public.schedule_events FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'assistant'));

CREATE OR REPLACE FUNCTION public.create_schedule_draft(_month text, _cells jsonb, _events jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  _schedule_id uuid;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'assistant')) THEN
    RAISE EXCEPTION 'Acesso não autorizado';
  END IF;
  IF jsonb_typeof(_events) <> 'array' THEN
    RAISE EXCEPTION 'Eventos inválidos';
  END IF;
  INSERT INTO public.schedules (month, status, cells)
  VALUES (_month, 'Rascunho', _cells)
  RETURNING id INTO _schedule_id;
  INSERT INTO public.schedule_events (schedule_id, event_date, sector, min_workers, employee_ids, notes, created_by)
  SELECT
    _schedule_id,
    (item->>'event_date')::date,
    item->>'sector',
    COALESCE((item->>'min_workers')::integer, 0),
    COALESCE(item->'employee_ids', '[]'::jsonb),
    COALESCE(item->>'notes', ''),
    auth.uid()
  FROM jsonb_array_elements(_events) AS item;
  RETURN _schedule_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_schedule_draft(text, jsonb, jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_schedule_draft(text, jsonb, jsonb) TO authenticated, service_role;

-- 0003_add_events_to_existing_draft
CREATE OR REPLACE FUNCTION public.add_schedule_events(_schedule_id uuid, _cells jsonb, _events jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'assistant')) THEN
    RAISE EXCEPTION 'Acesso não autorizado';
  END IF;
  IF jsonb_typeof(_events) <> 'array' OR jsonb_array_length(_events) = 0 THEN
    RAISE EXCEPTION 'Informe ao menos um evento';
  END IF;
  UPDATE public.schedules
  SET cells = _cells
  WHERE id = _schedule_id AND status = 'Rascunho';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Somente rascunhos podem receber eventos';
  END IF;
  INSERT INTO public.schedule_events (schedule_id, event_date, sector, min_workers, employee_ids, notes, created_by)
  SELECT
    _schedule_id,
    (item->>'event_date')::date,
    item->>'sector',
    COALESCE((item->>'min_workers')::integer, 0),
    COALESCE(item->'employee_ids', '[]'::jsonb),
    COALESCE(item->>'notes', ''),
    auth.uid()
  FROM jsonb_array_elements(_events) AS item;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.add_schedule_events(uuid, jsonb, jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.add_schedule_events(uuid, jsonb, jsonb) TO authenticated, service_role;

-- 0004_add_entry_operational_details
ALTER TABLE public.entries
  ADD COLUMN quantity_kg NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN declaration_hours NUMERIC(8,2) NOT NULL DEFAULT 0,
  ADD COLUMN declaration_outcome TEXT NOT NULL DEFAULT '';

ALTER TABLE public.entries
  ADD CONSTRAINT entries_quantity_kg_nonnegative CHECK (quantity_kg >= 0),
  ADD CONSTRAINT entries_declaration_hours_nonnegative CHECK (declaration_hours >= 0),
  ADD CONSTRAINT entries_declaration_outcome_valid CHECK (
    declaration_outcome IN ('', 'Veio trabalhar depois', 'Pegou falta', 'Abono somente das horas')
  );

