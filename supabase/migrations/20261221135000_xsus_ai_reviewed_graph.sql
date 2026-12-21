create table public.xsus_ai_reviewed_graph (
  conversation_id uuid primary key,
  user_id uuid not null,
  revision bigint not null check (revision between 1 and 9007199254740991),
  edges jsonb not null check (jsonb_typeof(edges)='array' and jsonb_array_length(edges)<=64 and octet_length(edges::text)<=131072),
  published_at timestamptz not null default now(),
  foreign key (conversation_id,user_id) references public.ai_conversations(id,user_id) on delete cascade
);
alter table public.xsus_ai_reviewed_graph enable row level security;
alter table public.xsus_ai_reviewed_graph force row level security;
revoke all on public.xsus_ai_reviewed_graph from public, anon, authenticated;
grant select on public.xsus_ai_reviewed_graph to authenticated;
create policy read_current_own_graph on public.xsus_ai_reviewed_graph for select to authenticated
using (user_id=(select auth.uid()) and published_at<=now()
       and published_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC');
