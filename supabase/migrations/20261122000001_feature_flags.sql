-- Feature flags como interruptores de emergência (kill switch).
-- Até aqui as flags existiam, mas só a equipe lia e ninguém as alterava nem consultava. Agora:
--   * qualquer visitante lê o estado (não é segredo; o servidor precisa dele para bloquear ações);
--   * só settings.manage alterna, com motivo, e cada troca vai para a auditoria.
-- As três flags nascem ligadas: elas descrevem o comportamento atual do app. Em produção, desligue
-- `payments_enabled` logo após o `db push` e só religue com o Asaas aprovado (runbook go-live).

create or replace function public.get_feature_flags()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(key, enabled), '{}'::jsonb) from public.feature_flags;
$$;
revoke execute on function public.get_feature_flags() from public;
grant execute on function public.get_feature_flags() to anon, authenticated;

create or replace function public.set_feature_flag(p_key text, p_enabled boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old boolean;
begin
  if not public.staff_can('settings.manage') then
    raise exception 'permissão negada' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'justificativa obrigatória' using errcode = '22023';
  end if;
  if p_enabled is null then
    raise exception 'valor inválido' using errcode = '22023';
  end if;
  select enabled into v_old from public.feature_flags where key = p_key for update;
  if not found then
    raise exception 'flag não encontrada' using errcode = 'P0002';
  end if;
  update public.feature_flags
     set enabled = p_enabled, updated_by = auth.uid(), updated_at = now()
   where key = p_key;
  perform private.audit('feature_flag.update', 'feature_flag', p_key, p_reason,
    jsonb_build_object('old', v_old, 'new', p_enabled));
end;
$$;
revoke execute on function public.set_feature_flag(text, boolean, text) from public, anon;
grant execute on function public.set_feature_flag(text, boolean, text) to authenticated;

update public.feature_flags set enabled = true, updated_at = now();

update public.feature_flags set description = 'Cobranças: checkout, assinaturas, mimos e compras. Desligada, ninguém consegue pagar.'
 where key = 'payments_enabled';
update public.feature_flags set description = 'Criadores publicam posts e pacotes. Desligada, só rascunhos.'
 where key = 'creator_publishing';
update public.feature_flags set description = 'Carteira do criador: novos pedidos de saque e troca de chave Pix.'
 where key = 'wallets';
