-- Enforce check-in transitions inside PostgreSQL and keep used passes immutable.
begin;

-- The browser may call these RPCs, but must not write the underlying tables directly.
revoke all on table pase.spaces, pase.events, pase.tickets from public, anon, authenticated;

-- The workspace RPC still saves event and ticket edits atomically. A used ticket
-- cannot be removed, edited, reverted, or newly marked as used through this API.
create or replace function public.is505_pase(expected integer default null, payload jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $body$
declare
  wid text := pase.space_id();
  ver integer;
  result jsonb;
begin
  if wid is null then raise exception 'Falta la sesión' using errcode='42501'; end if;
  if payload is not null then
    if octet_length(payload::text)>360000 or jsonb_typeof(payload->'events') is distinct from 'array'
      or jsonb_typeof(payload->'tickets') is distinct from 'array' then
      raise exception 'Datos incorrectos' using errcode='22023';
    end if;
    if jsonb_array_length(payload->'events')>1000 or jsonb_array_length(payload->'tickets')>1000 then
      raise exception 'Demasiados registros' using errcode='22023';
    end if;
    insert into pase.spaces(space) values(wid) on conflict do nothing;
    select revision into ver from pase.spaces where space=wid for update;
    if ver is distinct from expected then return jsonb_build_object('conflict',true); end if;

    if exists(
      select 1 from pase.tickets saved
      where saved.space=wid and saved."checkedIn" is true
        and not exists(
          select 1 from jsonb_array_elements(payload->'tickets') as incoming(r)
          where r->>'id'=saved.id and r->>'eventId'=saved."eventId"
            and r->>'name'=saved.name and r->>'code'=saved.code
            and r->>'checkedIn'='true'
        )
    ) then
      raise exception 'Una entrada usada no se puede editar ni eliminar.' using errcode='23514';
    end if;

    if exists(
      select 1 from jsonb_array_elements(payload->'tickets') as incoming(r)
      where r->>'checkedIn'='true'
        and not exists(
          select 1 from pase.tickets saved
          where saved.space=wid and saved.id=r->>'id' and saved."checkedIn" is true
        )
    ) then
      raise exception 'El ingreso solo se registra mediante la operación de validación.' using errcode='23514';
    end if;

    delete from pase.tickets where space=wid;
    delete from pase.events where space=wid;
    insert into pase.events
    select wid,i::int,(r->>'id')::text,(r->>'name')::text,(r->>'date')::date,(r->>'capacity')::integer
    from jsonb_array_elements(payload->'events') with ordinality as records(r,i);
    insert into pase.tickets
    select wid,i::int,(r->>'id')::text,(r->>'eventId')::text,(r->>'name')::text,(r->>'code')::text,(r->>'checkedIn')::boolean
    from jsonb_array_elements(payload->'tickets') with ordinality as records(r,i);

    if exists(select 1 from pase.events e where e.space=wid and
       e.capacity < (select count(*) from pase.tickets t where t.space=wid and t."eventId"=e.id))
       then raise exception 'Aforo superado' using errcode='23514'; end if;

    update pase.spaces set revision=revision+1,updated_at=now() where space=wid;
  end if;
  select jsonb_build_object('revision',revision,'data',case when revision=0 then null else
    jsonb_build_object('events', (select coalesce(jsonb_agg((to_jsonb(q)-'space'-'position') order by q.position),'[]'::jsonb) from pase.events q where space=wid),'tickets', (select coalesce(jsonb_agg((to_jsonb(q)-'space'-'position') order by q.position),'[]'::jsonb) from pase.tickets q where space=wid)) end)
    into result from pase.spaces where space=wid;
  return coalesce(result,jsonb_build_object('revision',0,'data',null));
end
$body$;

create unique index if not exists tickets_code_ci_idx on pase.tickets(space, lower("code"));

create function public.is505_pase_check_in(p_event_id text, p_ticket_code text)
returns jsonb language plpgsql security definer set search_path = '' as $body$
declare
  wid text := pase.space_id();
  ver integer;
  pass pase.tickets%rowtype;
begin
  if wid is null then raise exception 'Falta la sesión' using errcode='42501'; end if;
  if p_event_id is null or length(p_event_id)>128 or p_ticket_code is null or length(p_ticket_code)>128 then
    raise exception 'Código o evento no válido' using errcode='22023';
  end if;

  -- All workspace writes lock this row first. This serializes check-ins and saves
  -- for a session, including two scans of the same pass arriving together.
  select revision into ver from pase.spaces where space=wid for update;
  if not found then return jsonb_build_object('status','not_found','revision',0); end if;

  select * into pass from pase.tickets
  where space=wid and "eventId"=p_event_id and lower(btrim("code"))=lower(btrim(p_ticket_code));
  if not found then return jsonb_build_object('status','not_found','revision',ver); end if;
  if pass."checkedIn" then return jsonb_build_object('status','already_used','revision',ver); end if;

  update pase.tickets set "checkedIn"=true
  where space=wid and id=pass.id and "checkedIn" is false
  returning * into pass;
  if not found then return jsonb_build_object('status','already_used','revision',ver); end if;

  update pase.spaces set revision=revision+1,updated_at=now()
  where space=wid returning revision into ver;
  return jsonb_build_object('status','checked_in','revision',ver);
end
$body$;

revoke all on function public.is505_pase(integer,jsonb) from public, anon, authenticated;
grant execute on function public.is505_pase(integer,jsonb) to anon;
revoke all on function public.is505_pase_check_in(text,text) from public, anon, authenticated;
grant execute on function public.is505_pase_check_in(text,text) to anon;
notify pgrst, 'reload schema';
commit;
