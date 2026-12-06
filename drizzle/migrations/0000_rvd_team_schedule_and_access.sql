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
INSERT INTO public.access_invites(email,role) VALUES('matheus.carvalho@grupodecio.com.br','manager');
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
INSERT INTO public.employees(name,job,sector,regime,start_time,end_time,lunch_time,initial_pattern,rules,vacancy) VALUES
('Carol','Atendente','Atendimento','5x2','07:00','16:24','09:00','TTTTFTTTTTTFTTTFTTTFTTFTTTTTFTT','{"8":2,"9":1,"11":4,"12":"Q","14":0,"15":3,"16":6,"18":"6x1","22":7,"29":"2026-12-16"}',false),
('Cícero','Atendente','Atendimento','5x2','07:00','16:24','09:30','TTFTTTTTTFTTTTTTFTFTFTFTTTFTTTT','{"8":3,"9":0,"11":6,"12":"Q","14":5,"15":4,"16":2,"18":"6x1","22":5}',false),
('Lucinete','Atendente','Atendimento','5x2','07:00','16:24','10:00','TTTTTTFTTTTTTFTTFTTTTFTTFTFTTFT','{"8":2,"9":0,"11":4,"12":"Q","14":0,"15":3,"16":6,"18":"6x1","22":2}',false),
('Ana Sofia','Atendente','Atendimento','5x2','07:00','16:24','11:00','TFTTTTTTFTTTTTTFTTFTFTTTFTFTTFT','{"8":2,"9":0,"11":4,"12":"Q","14":0,"15":2,"16":6,"18":"6x1","22":4,"29":"2026-12-18"}',false),
('Ana Maria','Atendente','Atendimento','5x2','07:00','16:24','11:30','FTTTTFTFTTTTTTFTTTTFTFTTTTTFTTT','{"8":2,"9":1,"11":3,"12":"Q","14":0,"15":2,"16":6,"18":"6x1","22":3}',false),
('Cláudia','Atendente','Atendimento','5x2','05:30','14:54','09:00','TTTFTFTTTTFTTTTFTFTFTTTTFTTFTFT','{"8":2,"9":1,"11":6,"12":"Q","14":0,"15":2,"16":4,"18":"6x1","22":6,"23":"2026-11-02","29":"2026-12-18"}',false),
('Thaine','Atendente','Atendimento','12x36','11:00','23:00','—','FTFTFTFTFTFTFTFTFTFTFTFTFTFTFTF','{"9":1,"12":"N"}',false),
('Wykerlle','Atendente','Atendimento','12x36','11:00','23:00','—','TFTFTFTFTFTFTFTFTFTFTFTFTFTFTFT','{"9":0,"12":"N"}',false),
('Maria Paula','Atendente','Atendimento','12x36','11:00','23:00','—','TFTFTFTFTFTFTFTFTFTFTFTFTFTFTFT','{"9":0,"12":"N"}',false),
('Vera Lúcia','Atendente','Atendimento','12x36','11:00','23:00','—','TFTFTFTFTFTFTFTFTFTFTFTFTFTFTFT','{"9":0,"12":"N","23":"2026-11-01"}',false),
('Dhenife','Atendente','Atendimento','12x36','11:00','23:00','—','FTFTFTFTFTFTFTFTFTFTFTFTFTFTFTF','{"9":1,"12":"N"}',false),
('Raiane','Atendente','Atendimento','12x36','11:00','23:00','—','FTFTFTFTFTFTFTFTFTFTFTFTFTFTFTF','{"9":1,"12":"N"}',false),
('Sebastião','Atendente','Atendimento','12x36','11:00','23:00','—','TFTFTFTFTFTFTFTFTFTFTFTFTFTFTFT','{"9":0,"12":"N","23":"2026-11-05"}',false),
('Rafaela','Atendente','Atendimento','12x36','11:00','23:00','—','FTFTFTFTFTFTFTFTFTFTFTFTFTFTFTF','{"9":1,"12":"N","23":"2026-11-01"}',false),
('Divina','Salgadeira','Confeitaria','5x2','07:00','16:24','10:00','TTTTFTTFTTTTTTFTFTTFTTTTFTTFTTT','{"8":2,"9":1,"11":5,"12":"Q","14":0,"15":2,"16":5,"18":"6x1","22":3}',false),
('Célia','Confeiteira','Confeitaria','5x2','07:00','16:24','11:00','FTTTTTFTTTTTTFTFTTTTFTFTTTFTTFTT','{"8":2,"9":0,"11":4,"12":"Q","14":0,"15":2,"16":4,"18":"6x1","22":2}',false),
('Arnerildo','Churrasqueiro','Açougue','5x2','07:00','16:24','10:00','TFTTTTTFTTTTTTFTTTFTFTFTTTFTFTT','{"8":3,"9":0,"11":3,"12":"Q","14":2,"15":2,"16":4,"18":"6x1","22":3}',false),
('Kevyn','Açougueiro','Açougue','5x2','07:00','16:24','11:00','TTTTFTFTTTTTTFTFTTTTTFTTTFTFTTF','{"8":3,"9":1,"11":4,"12":"Q","14":3,"15":2,"16":5,"18":"6x1","22":2}',false),
('Fabrício','Açougueiro','Açougue','5x2','07:00','16:24','10:30','TTFTTTFTTTTTTFTTFTTFTTTFTTTTTFT','{"8":3,"9":2,"11":5,"12":"Q","14":4,"15":3,"16":5,"18":"6x1","22":2}',false),
('Bárbara','Cozinheira','Cozinha','5x2','07:00','16:24','09:00','TTTTFTTTTTTFTTFTTTTFTTFTTTTTFTT','{"8":2,"9":1,"11":4,"12":"Q","14":0,"15":3,"16":6,"18":"6x1","22":7,"29":"2026-12-19"}',false),
('Eny Arantes','Cozinheira','Cozinha','5x2','07:00','16:24','09:30','TFTTTTTTFTTTTTTFTFTTFTTTFTFTTFT','{"8":2,"9":0,"11":4,"12":"R","14":0,"15":2,"16":6,"18":"6x1","22":4,"29":"2026-12-17"}',false),
('Manoel','Aux. Cozinha','Cozinha','5x2','07:00','16:24','10:00','FTTTTTTFTTTTTTFTTTFTTFTTTFTTFTT','{"8":3,"9":1,"11":5,"12":"Q","14":3,"15":6,"16":4,"18":"6x1","22":3}',false),
('Islândia','Saladeira','Cozinha','5x2','07:00','16:24','10:30','TTTTFTTTTTTFTTTTFTFTTTTTFTFTTFT','{"8":2,"9":0,"11":4,"12":"Q","14":0,"15":3,"16":6,"18":"6x1","22":4,"29":"2026-12-17"}',false),
('Débora','Aux. Cozinha','Cozinha','5x2','07:00','16:24','11:00','TTTTTTFTTTTTTFTTTTTFTTFTTTTFTTT','{"8":2,"9":1,"11":2,"12":"Q","14":0,"15":2,"16":6,"18":"6x1","22":2}',false),
('Eliane','Cozinheira','Cozinha','12x36','11:00','23:00','—','VVVTFTFTFTFTFTFTFTFTFTFTFTFTFTF','{"9":1,"12":"N","24":"2026-11-04","25":"2026-12-03"}',false),
('Marliete','Aux. Cozinha','Cozinha','12x36','11:00','23:00','—','FTFTFTFTFTFTFTFTFTFTFTFTFTFTFTF','{"9":1,"12":"N"}',false),
('Sidnei','Aux. Cozinha','Cozinha','12x36','11:00','23:00','—','FTFTFTFTFTFTFTFTFTFTFTFTFTFTFTF','{"9":1,"12":"N"}',false),
('Iene','Cozinheira','Cozinha','12x36','11:00','23:00','—','TFTFTFTFTFTFTFTFTFTFTFTFTFTFTFT','{"9":0,"12":"N"}',false),
('Karley','Aux. Cozinha','Cozinha','12x36','11:00','23:00','—','TFTFTFTFTFTFTFTFTFTFTFTFTFTFTFT','{"9":0,"12":"N"}',false),
('Simaria','Aux. Cozinha','Cozinha','12x36','11:00','23:00','—','TFTFTFTFTFTFTFTFTFTFTFTFTFTFTFT','{"9":0,"12":"N","23":"2026-11-03"}',false),
('Raydelis','Aux. Cozinha','Cozinha','5x2','07:00','16:24','10:00','TTFTTTTTTFTTTTTFTTFTTFTTFTFTTFT','{"8":2,"9":0,"11":4,"12":"Q","14":0,"15":3,"16":6,"18":"6x1","22":5,"29":"2026-12-17"}',false),
('Auricélia','Aux. Cozinha','Cozinha','5x2','07:00','16:24','10:00','TTTFTTTFTTTTTTFTTFTFTTTFTTTFTTT','{"8":2,"9":1,"11":5,"12":"Q","14":0,"15":2,"16":6,"18":"6x1","22":3}',false),
('Raimunda','Assistente Administrativo','Estoque','5x2','07:00','16:24','10:00','VVTTTFTTTTTFTTFTTTTFTFTTFTFTFTT','{"8":1,"9":0,"11":5,"12":"S","18":"6x1","22":2,"24":"2026-11-03","25":"2026-12-02"}',false),
('Lucas','Aux. de Estoque','Estoque','5x2','07:00','16:24','11:00','TTTTTFTTTTFTTFTTTTTFFTTTFTFFTTT','{"8":1,"9":0,"11":2,"12":"S","18":"6x1","22":2,"29":"2026-12-16"}',false),
('Gabriel','Estoquista','Estoque','5x2','07:00','16:24','09:30','FTTTTFTTTTTFTTTTTFTFTTFTFTFTTFT','{"9":0,"12":"W","18":"6x1","22":3}',false),
('Renata','Operadora de Caixa','Caixa','12x36','06:00','18:00','—','FTFTFTFTFTFTFTFTFTFTFTFTFTFTFTF','{"9":1,"12":"N"}',false),
('Jéssica','Operadora de Caixa','Caixa','12x36','11:00','23:00','—','FTFTFTFTFTFTFTFTFTFTFTFTFTFTFTF','{"9":1,"12":"N"}',false),
('Thays','Operadora de Caixa','Caixa','12x36','06:00','18:00','—','TFTFTFTFTFTFTFTFTFTFTFTFTFTFTFT','{"9":0,"12":"N"}',false),
('Maria Vitória','Operadora de Caixa','Caixa','12x36','11:00','23:00','—','TFTFTFTFTFTFTFTFTFTFTFTFTFTFTFT','{"9":0,"12":"N"}',false),
('Erenice','Chapista','Chapa','12x36','05:00','17:00','—','TFTFTFTFTFTFTFTFTFTFTFTFTFTFTFT','{"9":0,"12":"N"}',false),
('Ana Vitória','Chapista','Chapa','12x36','11:00','23:00','—','TFTFTFTFTFTFTFTFTFTFTFTFTFTFTFT','{"9":0,"12":"N"}',false),
('Ivana','Chapista','Chapa','12x36','11:00','23:00','—','TFTFTFTFTFTFTFTFTFTFTFTFTFTFTFT','{"9":0,"12":"N"}',false),
('Nair','Chapista','Chapa','12x36','05:00','17:00','—','FTFTFTFTFTFTFTFTFTFTFTFTFTFTFTF','{"9":1,"12":"N"}',false),
('Catia','Chapista','Chapa','12x36','11:00','23:00','—','FTFTFTFTFTFTFTFTFTFTFTFTFTFTFTF','{"9":1,"12":"N"}',false),
('Angélica','Chapista','Chapa','12x36','11:00','23:00','—','FTFTFTFTFTFTFTFTFTFTFTFTFTFTFTF','{"9":1,"12":"N"}',false),
('Mayara Borges','Supervisora','Liderança Noite','12x36','11:00','23:00','—','VVTTTTFTTTTTTFTTFTTTFTFTFTFFFTF','{"9":1,"12":"N","18":"6x1","22":5,"24":"2026-11-03","25":"2026-12-02"}',false),
('Matheus','Gerente de Restaurante','Liderança Manhã','5x2','08:00','17:24','11:00','FTTTTTTFTTTTTTFTTTFFTFTTTTTFTTT','{"8":2,"9":1,"11":3,"12":"T","14":2,"18":"6x1","22":3}',false),
('Erico','Nutricionista','Liderança Manhã','5x2','07:00','16:24','11:00','TTTTTFTTTTTTTFTFTTTFTTFTTFTTTFT','{"8":2,"9":1,"11":4,"12":"E","14":4,"18":"6x1","22":2,"23":"2026-11-09"}',false),
('Aislane Ranny','Encarregada','Liderança Manhã','12x36','06:00','18:00','—','TTTTTFTTTTTTTFTFTFTTTFTFTFTFFFT','{"9":0,"12":"N","18":"6x1","22":2}',false),
('Heiter','Supervisor','Liderança Noite','12x36','11:00','23:00','—','TTTTTTTTFTTTTTTFTFFFTFTFTFTTTFT','{"9":0,"12":"N","18":"6x1","22":2}',false),
('Allana','Encarregada','Liderança Manhã','12x36','06:00','18:00','—','FTTTTTTFTTTTTTFTFTFFFTFTFTFTTTF','{"9":1,"12":"N","18":"6x1","22":3}',false),
('Edvaldo','Aux. de Serviços Gerais','Limpeza','5x2','05:00','14:24','10:00','TTTTTTTFTTTTTTFTTTTFTFTTFTTTFTT','{"8":3,"9":0,"11":3,"12":"Q","14":2,"15":2,"16":4,"18":"6x1","22":3}',false),
('Paulo','Aux. de Serviços Gerais','Limpeza','5x2','05:00','14:24','11:00','TTTTTTFTTTTTTFTFTTTTFTTTTTFTTFT','{"8":3,"9":1,"11":4,"12":"Q","14":3,"15":2,"16":4,"18":"6x1","22":2}',false),
('Eliane','Aux. de Serviços Gerais','Limpeza','12x36','11:00','23:00','—','TFTFTFTFTFTFTFTFTFTFTFTFTFTFTFT','{"9":0,"12":"N"}',false),
('Josivaldo','Aux. de Serviços Gerais','Limpeza','12x36','11:00','23:00','—','FTFTFTFTFTFTFTFTFTFTFTFTFTFTFTF','{"9":1,"12":"N"}',false),
('Nova cozinheira','Cozinheira','Cozinha','5x2','07:00','16:24','10:30','T------------TTTTTFTFTTTFTFTFTT','{"8":2,"9":0,"11":4,"12":"Q","14":0,"15":2,"16":6,"18":"6x1","22":6,"29":"2026-12-17"}',true);
INSERT INTO public.schedules(month,status,cells) SELECT '2026-12','Importada',jsonb_object_agg(id::text,(SELECT jsonb_agg(CASE substr(initial_pattern,i,1) WHEN 'V' THEN 'FÉR' WHEN '-' THEN '–' ELSE substr(initial_pattern,i,1) END ORDER BY i) FROM generate_series(1,31) AS i)) FROM public.employees;