-- Only the trusted reviewer writes date-specific projections.
create table xsus_ai_v4.projections (
 conversation_id uuid not null references xsus_ai_v4.stores(conversation_id) on delete cascade,
 generation bigint not null check (generation>0),
 effective_on date not null,
 valid_until date not null check(valid_until >= effective_on and valid_until-effective_on <= 90),
 revision bigint not null check(revision between 1 and 9007199254740991),
 edges jsonb not null check(jsonb_typeof(edges)='array' and jsonb_array_length(edges)<=64 and octet_length(edges::text)<=131072),
 primary key(conversation_id,effective_on)
);
alter table xsus_ai_v4.projections enable row level security;
revoke all on xsus_ai_v4.projections from public,anon,authenticated,service_role;

create function xsus_ai_v4.refresh_reviewed() returns integer
language plpgsql security invoker set search_path = '' as $$
declare
 today date := (statement_timestamp() at time zone 'UTC')::date;
 item record;
 total integer := 0;
begin
 for item in
  select s.conversation_id,s.user_id,s.generation,p.revision,p.edges
  from xsus_ai_v4.stores s
  join public.ai_conversations c on c.id=s.conversation_id and c.user_id=s.user_id
  join lateral (
    select a.revision,a.edges from xsus_ai_v4.projections a
    where a.conversation_id=s.conversation_id and a.generation=s.generation
      and today between a.effective_on and a.valid_until
    order by a.effective_on desc limit 1
  ) p on true
  where s.checked_on<today
  order by s.checked_on,s.conversation_id
  limit 250 for update of c skip locked
 loop
  update public.xsus_ai_reviewed_graph g set edges=item.edges,published_at=statement_timestamp()
   where g.conversation_id=item.conversation_id and g.user_id=item.user_id
     and g.revision=item.revision and g.published_at < (today::timestamp at time zone 'UTC');
  if found then
    update xsus_ai_v4.stores set checked_on=today
     where conversation_id=item.conversation_id and generation=item.generation;
    total := total+1;
  end if;
 end loop;
 return total;
end $$;
revoke all on function xsus_ai_v4.refresh_reviewed() from public,anon,authenticated,service_role;
create extension if not exists pg_cron;
select cron.schedule('xsus-ai-v4-reviewed-refresh','* * * * *','select xsus_ai_v4.refresh_reviewed()');