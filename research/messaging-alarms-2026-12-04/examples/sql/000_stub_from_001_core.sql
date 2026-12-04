-- 000_stub_from_001_core.sql — TEST STUB ONLY.
-- A minimal excerpt of reference-slice/apps/server/migrations/001_core.sql (+ 002, 004)
-- so the proposed 007 migration can be exercised on PostgreSQL 16 WITHOUT PostGIS.
-- Copied shapes: workspaces, memberships, gc_current_user(), gc_is_member(), gc_role(),
-- and their RLS policies. The items/ops/conflicts tables (which need PostGIS) are omitted.
-- Run as gc_owner. Never use this file in the real repository.
create extension if not exists pgcrypto;

create table workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  kind text not null check (kind in ('personal','shared','exercise')),
  created_by text not null,
  created_at timestamptz not null default now()
);
create table memberships (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id text not null,
  role text not null check (role in ('owner','coordinator','member','viewer')),
  added_by text not null,
  added_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create function gc_current_user() returns text language sql stable as
  $$ select nullif(current_setting('app.user_id', true), '') $$;
create function gc_is_member(ws uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from memberships m where m.workspace_id = ws and m.user_id = gc_current_user()) $$;
create function gc_role(ws uuid) returns text language sql stable security definer set search_path = public as
  $$ select role from memberships m where m.workspace_id = ws and m.user_id = gc_current_user() $$;
alter table workspaces enable row level security;
alter table memberships enable row level security;
create policy ws_read on workspaces for select using (gc_is_member(id) or created_by = gc_current_user());
create policy mem_read on memberships for select using (gc_is_member(workspace_id));
grant usage on schema public to gc_app;
grant select on workspaces, memberships to gc_app;
grant execute on function gc_current_user(), gc_is_member(uuid), gc_role(uuid) to gc_app;
