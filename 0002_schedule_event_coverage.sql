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