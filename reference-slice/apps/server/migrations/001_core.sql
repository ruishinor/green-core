-- 001_core.sql — Green Core core schema. Run as the OWNER role (gc_owner), never as gc_app.
-- Tables are owned by gc_owner; the application connects as gc_app, which is subject to RLS.
create extension if not exists postgis;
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

create table invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  email text not null,
  role text not null check (role in ('coordinator','member','viewer')),
  invited_by text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  unique (workspace_id, email)
);

create table items (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  id uuid not null,
  version integer not null check (version >= 1),
  deleted boolean not null default false,
  fields jsonb not null,
  field_versions jsonb not null,       -- {"title": 3, "geometry": 1, ...}
  field_actors jsonb not null default '{}', -- {"title": "<user id>", ...} who last changed each field
  last_seq bigint not null,            -- ops.seq of the last change (pull cursor)
  geom geometry(Geometry, 4326) generated always as (
    case when jsonb_typeof(fields->'geometry') = 'object'
         then ST_SetSRID(ST_GeomFromGeoJSON(fields->'geometry'), 4326) end) stored,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_by text not null,
  updated_at timestamptz not null default now(),
  primary key (workspace_id, id)
);
create index items_pull_idx on items (workspace_id, last_seq);
create index items_geom_idx on items using gist (geom);

create table ops (
  seq bigserial primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  op_id uuid not null unique,          -- idempotency key from the client
  item_id uuid not null,
  actor text not null,
  type text not null check (type in ('create','patch','delete')),
  payload jsonb not null,
  result jsonb not null,
  received_at timestamptz not null default now()
);
create index ops_ws_seq_idx on ops (workspace_id, seq);

create table conflicts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  item_id uuid not null,
  op_id uuid not null,
  actor text not null,
  fields text[] not null,
  proposed jsonb not null,             -- the losing client's values
  server_values jsonb not null,        -- what the server kept
  server_version integer not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by text
);

-- ---------- Row-level security (defence in depth; the app also checks) ----------
-- Membership test runs as the function owner (gc_owner, table owner => not subject to RLS),
-- which avoids recursive policies on memberships.
create function gc_current_user() returns text language sql stable as
  $$ select nullif(current_setting('app.user_id', true), '') $$;
create function gc_is_member(ws uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from memberships m where m.workspace_id = ws and m.user_id = gc_current_user()) $$;
create function gc_role(ws uuid) returns text language sql stable security definer set search_path = public as
  $$ select role from memberships m where m.workspace_id = ws and m.user_id = gc_current_user() $$;

alter table workspaces enable row level security;
alter table memberships enable row level security;
alter table invitations enable row level security;
alter table items enable row level security;
alter table ops enable row level security;
alter table conflicts enable row level security;

create policy ws_read on workspaces for select using (gc_is_member(id) or created_by = gc_current_user());
create policy ws_insert on workspaces for insert with check (created_by = gc_current_user());
create policy mem_read on memberships for select using (gc_is_member(workspace_id));
create policy mem_write on memberships for insert with check (
  gc_role(workspace_id) in ('owner','coordinator')
  or (user_id = gc_current_user() and role = 'owner'
      and exists (select 1 from workspaces w where w.id = workspace_id and w.created_by = gc_current_user())));
create policy inv_all on invitations for all using (gc_role(workspace_id) in ('owner','coordinator'))
  with check (gc_role(workspace_id) in ('owner','coordinator'));
create policy items_read on items for select using (gc_is_member(workspace_id));
create policy items_write on items for insert with check (gc_role(workspace_id) in ('owner','coordinator','member'));
create policy items_update on items for update using (gc_role(workspace_id) in ('owner','coordinator','member'));
create policy ops_read on ops for select using (gc_is_member(workspace_id));
create policy ops_insert on ops for insert with check (gc_role(workspace_id) in ('owner','coordinator','member') and actor = gc_current_user());
create policy conf_read on conflicts for select using (gc_is_member(workspace_id));
create policy conf_insert on conflicts for insert with check (gc_is_member(workspace_id));
create policy conf_update on conflicts for update using (gc_role(workspace_id) in ('owner','coordinator','member'));

grant usage on schema public to gc_app;
grant select, insert, update on workspaces, memberships, invitations, items, ops, conflicts to gc_app;
grant usage on sequence ops_seq_seq to gc_app;
grant execute on function gc_current_user(), gc_is_member(uuid), gc_role(uuid) to gc_app;

-- Narrow, audited escalation points used by the sign-up hook (runtime never holds owner credentials).
create function gc_has_invitation(p_email text) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from invitations where lower(email) = lower(p_email) and accepted_at is null and expires_at > now()) $$;
create function gc_accept_invitations(p_email text, p_user_id text) returns integer language sql volatile security definer set search_path = public as $$
  with acc as (update invitations set accepted_at = now()
               where lower(email) = lower(p_email) and accepted_at is null and expires_at > now()
               returning workspace_id, role, invited_by),
       ins as (insert into memberships (workspace_id, user_id, role, added_by)
               select workspace_id, p_user_id, role, invited_by from acc on conflict do nothing returning 1)
  select count(*)::int from ins $$;
revoke all on function gc_has_invitation(text), gc_accept_invitations(text, text) from public;
grant execute on function gc_has_invitation(text), gc_accept_invitations(text, text) to gc_app;
