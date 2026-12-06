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