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