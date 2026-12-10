begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

select is((select enabled from public.feature_flags where key = 'events_enabled'), false, 'flag começa desligada');
update public.feature_flags set enabled = true where key = 'events_enabled';

delete from public.creator_verifications where user_id = '00000000-0000-4000-a000-000000000002';
insert into public.user_roles (user_id, role)
values ('00000000-0000-4000-a000-000000000002', 'creator') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000002","aal":"aal1"}', true);
select ok(not public.can_manage_events(), 'papel de criador sozinho é insuficiente');
select throws_ok(
  $$select public.save_event(null, 'Evento', 'Descrição', '2099-06-15T20:00', 'America/Sao_Paulo',
    'online', null, null, 'https://example.org/live', 'free', null)$$,
  '42501', 'publicação de eventos indisponível', 'banco bloqueia publicação sem identidade aprovada'
);
reset role;

insert into public.creator_verifications (
  user_id, status, legal_name, birth_date, document_front_path, selfie_path, decided_at, decision_reason
) values (
  '00000000-0000-4000-a000-000000000002', 'approved', 'Organizador Teste',
  '1990-01-01', 'x/doc.jpg', 'x/selfie.jpg', now(), 'Identidade aprovada'
);

set local role authenticated;
select ok(public.can_manage_events(), 'criador ativo e aprovado pode publicar');
select throws_ok(
  $$select public.save_event(null, 'Evento', 'Descrição', '2099-06-15T20:00', 'America/Sao_Paulo',
    'online', null, null, 'https://example.org/live', 'paid', null)$$,
  '23514', null, 'evento pago exige link externo'
);
select set_config('events_test.id', public.save_event(
  null, 'Noite de teste', 'Descrição', '2099-06-15T20:00', 'America/Sao_Paulo',
  'in_person', 'São Paulo', 'Casa de eventos', null, 'paid', 'https://example.org/ingressos'
)::text, true);
select is((select starts_at from public.events where id = current_setting('events_test.id')::uuid),
  '2099-06-15 23:00:00+00'::timestamptz, 'horário é convertido do fuso informado');
reset role;

set local role anon;
select is((select title from public.events where id = current_setting('events_test.id')::uuid), 'Noite de teste', 'visitante lê evento publicado');
select is((select handle from public.event_organizer(current_setting('events_test.id')::uuid)), 'criador_teste', 'visitante lê nome público do organizador');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000001","aal":"aal1"}', true);
select lives_ok($$select public.set_event_rsvp(current_setting('events_test.id')::uuid, true)$$, 'fã ativo confirma presença');
select lives_ok($$select public.set_event_rsvp(current_setting('events_test.id')::uuid, true)$$, 'confirmação repetida é idempotente');
select is((select count(*) from public.event_rsvps), 1::bigint, 'participante vê uma única confirmação');
select is((select count(*) from public.event_attendees(current_setting('events_test.id')::uuid)), 0::bigint, 'participante não consulta lista de pessoas');
select lives_ok($$select public.set_event_rsvp(current_setting('events_test.id')::uuid, false)$$, 'participante desfaz confirmação');
select is((select count(*) from public.event_rsvps), 0::bigint, 'confirmação desfeita sai da agenda');
select public.set_event_rsvp(current_setting('events_test.id')::uuid, true);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000003","aal":"aal1"}', true);
select is((select count(*) from public.event_rsvps), 0::bigint, 'outra conta não lê a confirmação privada');
select is((select count(*) from public.event_attendees(current_setting('events_test.id')::uuid)), 0::bigint, 'outra conta não consulta a lista');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000002","aal":"aal1"}', true);
select is((select count(*) from public.event_attendees(current_setting('events_test.id')::uuid)), 1::bigint, 'organizador consulta os participantes por projeção pública');
select lives_ok($$select public.save_event(current_setting('events_test.id')::uuid, 'Evento atualizado',
  'Descrição', '2099-06-17T20:00', 'America/Sao_Paulo', 'in_person', 'São Paulo', 'Novo local', null,
  'paid', 'https://example.org/ingressos')$$, 'organizador edita evento futuro');
select ok(public.cancel_event(current_setting('events_test.id')::uuid), 'organizador cancela evento futuro');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000001","aal":"aal1"}', true);
select is((select e.status from public.events e join public.event_rsvps r on r.event_id = e.id
  where e.id = current_setting('events_test.id')::uuid), 'cancelled', 'agenda mantém o evento cancelado');
select throws_ok($$select public.set_event_rsvp(current_setting('events_test.id')::uuid, true)$$,
  'P0002', 'evento indisponível para confirmar presença', 'cancelamento encerra novas confirmações');
insert into public.reports (reporter_id, target_type, target_id, reason)
values (auth.uid(), 'event', current_setting('events_test.id')::uuid, 'spam');
select set_config('events_test.report_id', (select id::text from public.reports
  where target_id = current_setting('events_test.id')::uuid), true);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000004","aal":"aal2"}', true);
select lives_ok($$select public.decide_report(current_setting('events_test.report_id')::uuid,
  'resolved', 'Evento retirado no teste', true)$$, 'fila de denúncias retira evento');
reset role;
set local role anon;
select is((select count(*) from public.events where id = current_setting('events_test.id')::uuid), 0::bigint, 'visitante não lê evento retirado');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000002","aal":"aal1"}', true);
set local role authenticated;
select set_config('events_test.next_id', public.save_event(
  null, 'Segundo evento', 'Descrição', '2099-06-15T20:00', 'UTC', 'online',
  null, null, 'https://example.org/live', 'free', null
)::text, true);
reset role;
update public.profiles set status = 'blocked' where id = '00000000-0000-4000-a000-000000000002';
set local role anon;
select is((select count(*) from public.events where id = current_setting('events_test.next_id')::uuid), 0::bigint, 'bloqueio do organizador oculta eventos');
reset role;
set local role authenticated;
select ok(not public.can_manage_events(), 'criador bloqueado perde permissão de publicação');
reset role;

update public.profiles set status = 'active' where id = '00000000-0000-4000-a000-000000000002';
update public.feature_flags set enabled = false where key = 'events_enabled';
set local role anon;
select is((select count(*) from public.events), 0::bigint, 'flag desligada oculta o catálogo direto no banco');
reset role;
set local role authenticated;
select throws_ok($$select public.set_event_rsvp(current_setting('events_test.next_id')::uuid, true)$$,
  '42501', 'confirmação de eventos indisponível', 'flag desligada bloqueia confirmação direto no banco');
reset role;

update public.feature_flags set enabled = true where key in ('events_enabled', 'audience_age_verification');
set local role anon;
select is((select count(*) from public.events), 0::bigint, 'verificação de idade protege o catálogo pelo banco');
select is((select count(*) from public.event_organizer(current_setting('events_test.next_id')::uuid)),
  0::bigint, 'verificação de idade protege os dados do organizador pela RPC');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000001","aal":"aal1"}', true);
select throws_ok($$select public.set_event_rsvp(current_setting('events_test.next_id')::uuid, true)$$,
  '42501', 'confirmação de eventos indisponível', 'conta sem maioridade verificada não confirma pelo banco');
reset role;

select * from finish();
rollback;
