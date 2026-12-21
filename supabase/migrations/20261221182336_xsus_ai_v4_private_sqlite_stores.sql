-- XSUS AI V4. Only the trusted backend may open a store.
create schema xsus_ai_v4;
revoke all on schema xsus_ai_v4 from public, anon, authenticated, service_role;
create table xsus_ai_v4.empty_store (
 singleton boolean primary key default true check(singleton),
 sqlite_zlib bytea not null
);
insert into xsus_ai_v4.empty_store(sqlite_zlib) values(decode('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','base64'));
create table xsus_ai_v4.stores (
 conversation_id uuid primary key,
 user_id uuid not null,
 generation bigint not null default 1 check(generation > 0),
 sqlite_zlib bytea not null check(octet_length(sqlite_zlib) between 1 and 16777216),
 checked_on date not null,
 updated_at timestamptz not null default clock_timestamp(),
 foreign key(conversation_id,user_id) references public.ai_conversations(id,user_id) on delete cascade
);
create index xsus_ai_v4_due on xsus_ai_v4.stores(checked_on);
alter table xsus_ai_v4.empty_store enable row level security;
alter table xsus_ai_v4.stores enable row level security;
revoke all on all tables in schema xsus_ai_v4 from public, anon, authenticated, service_role;
-- Copy on first trusted write. Conversation deletion removes both the store and graph.
create view xsus_ai_v4.bound_stores with (security_invoker=true) as
 select c.id as conversation_id,c.user_id,coalesce(s.generation,0) as generation,
 coalesce(s.sqlite_zlib,e.sqlite_zlib) as sqlite_zlib
 from public.ai_conversations c cross join xsus_ai_v4.empty_store e
 left join xsus_ai_v4.stores s on s.conversation_id=c.id and s.user_id=c.user_id;
revoke all on xsus_ai_v4.bound_stores from public, anon, authenticated, service_role;