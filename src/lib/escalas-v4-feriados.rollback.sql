-- Regression check for holiday handling in escalas_verificar (v4). Read-only: needs a privileged session, writes nothing.
BEGIN;
DO $$
DECLARE s record; e jsonb; r jsonb; v jsonb; h text; msg text:='Adriano: feriado/recesso ou horas abonadas inválidos em 2027-03-26';
BEGIN
 SELECT md5(string_agg(md5(x::text),'' ORDER BY x.id::text)) INTO h FROM public.escalas_semanas x;
 SELECT * INTO STRICT s FROM public.escalas_semanas WHERE inicio='2027-03-22'; e:=s.equipe; r:=s.regras;
 -- (a) folga no feriado sem abono e (b) dia abonado são aceitos, mesmo sem a exceção registrada na semana (lista padrão)
 v:=public.escalas_verificar(e,r-'excecoes'); IF v::text LIKE '%feriado/recesso%' THEN RAISE EXCEPTION 'Feriado padrão recusado: %', v->'erros'; END IF;
 -- abono ausente na folga também vale
 v:=public.escalas_verificar(jsonb_set(e,'{0,dias,4}',(e->0->'dias'->4)-'abono_minutos'),r); IF v->'erros' ? msg THEN RAISE EXCEPTION 'Folga sem abono recusada'; END IF;
 -- folga com abono, ou nome diferente, são recusados
 v:=public.escalas_verificar(jsonb_set(e,'{0,dias,4,abono_minutos}','540'),r); IF NOT v->'erros' ? msg THEN RAISE EXCEPTION 'Folga com abono aceita'; END IF;
 v:=public.escalas_verificar(jsonb_set(e,'{0,dias,4,excecao}','"Outro"'),r); IF NOT v->'erros' ? msg THEN RAISE EXCEPTION 'Nome divergente aceito'; END IF;
 -- a exceção da semana prevalece sobre a lista padrão e semanas podem registrar feriados próprios
 v:=public.escalas_verificar(e,r||'{"excecoes":{"2027-03-26":"Paixão de Cristo"}}'); IF NOT v->'erros' ? msg THEN RAISE EXCEPTION 'Exceção da semana não prevaleceu'; END IF;
 v:=public.escalas_verificar(jsonb_set(e,'{0,dias,3}',(e->0->'dias'->3)||'{"excecao":"Feriado local","abono_minutos":540}'),r||'{"excecoes":{"2027-03-25":"Feriado local"}}'); IF v::text LIKE '%Adriano: feriado/recesso%' THEN RAISE EXCEPTION 'Feriado próprio da semana recusado'; END IF;
 IF (SELECT md5(string_agg(md5(x::text),'' ORDER BY x.id::text)) FROM public.escalas_semanas x) IS DISTINCT FROM h THEN RAISE EXCEPTION 'Semana alterada'; END IF;
END $$;
ROLLBACK;
