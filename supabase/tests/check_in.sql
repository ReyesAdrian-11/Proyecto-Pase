-- Run with psql against a disposable database after applying all migrations.
begin;
set local role anon;
set local request.headers = '{"x-workspace":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}';
do $$
declare
  fixture jsonb := '{
    "events":[{"id":"e-ci","name":"Prueba de ingreso","date":"2026-12-17","capacity":1}],
    "tickets":[{"id":"t-ci","eventId":"e-ci","name":"Invitado de prueba","code":"PASE-SQL-PRUEBA","checkedIn":false}]
  }';
  saved jsonb;
  first_check jsonb;
  second_check jsonb;
  revision integer;
begin
  saved := public.is505_pase(0,fixture);
  first_check := public.is505_pase_check_in('e-ci','PASE-SQL-PRUEBA');
  if first_check->>'status' is distinct from 'checked_in' then
    raise exception 'El primer ingreso debe permitirse: %', first_check;
  end if;
  second_check := public.is505_pase_check_in('e-ci','PASE-SQL-PRUEBA');
  if second_check->>'status' is distinct from 'already_used' then
    raise exception 'El segundo ingreso debe rechazarse: %', second_check;
  end if;
  saved := public.is505_pase(null,null);
  if saved->'data'->'tickets'->0->>'checkedIn' is distinct from 'true' then
    raise exception 'La entrada debe conservar el estado usado.';
  end if;
  begin
    update pase.tickets set "checkedIn"=false where id='t-ci';
    raise exception 'El rol público no debe escribir directamente en las tablas.';
  exception when insufficient_privilege then
    null;
  end;
  revision := (saved->>'revision')::integer;
  fixture := jsonb_set(fixture,'{tickets,0,checkedIn}','false'::jsonb);
  begin
    perform public.is505_pase(revision,fixture);
    raise exception 'La reversión del ingreso no fue bloqueada.';
  exception when check_violation then
    null;
  end;
end;
$$;
rollback;
