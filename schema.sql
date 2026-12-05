-- Run once in the Supabase SQL editor. This is a deliberately small MVP store.
-- Private schema: not exposed through the Supabase Data API.
create schema if not exists santa_private;
revoke all on schema santa_private from public, anon, authenticated;
create table if not exists santa_private.state (
  id integer primary key check (id = 1),
  data jsonb not null
);
revoke all on table santa_private.state from public, anon, authenticated;
