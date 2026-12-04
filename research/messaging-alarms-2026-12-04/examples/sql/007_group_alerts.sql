-- 007_group_alerts.sql — PROPOSAL for WP-4.10–4.13 (GC-ADR-007, not accepted).
-- Closed-group alerts modelled on CAP 1.2 (scope=Private), acknowledgements, and coarse
-- expiring check-ins. Append-only, forward-only, run as gc_owner like 001–006.
-- Defence in depth: the API checks role and membership; these RLS policies enforce the
-- same rules again at the database boundary (README: "Workspace isolation enforced twice").
-- Messages are NOT stored in `items`/`ops`: they are not map content, must not be exported
-- with the workspace, must not enter field-level conflict handling and need their own retention.

create sequence comms_seq;

create table group_alerts (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  id uuid not null,                         -- CAP identifier (client-generated UUID)
  op_id uuid not null unique,               -- idempotency key (same pattern as ops.op_id)
  payload_sha256 text not null,             -- canonical-JSON digest for replay checks
  sender_id text not null,
  status text not null check (status in ('Actual','Exercise')),
  event text not null check (event in ('need_help','meeting_point_change','hazard_nearby','status_check','all_clear','other')),
  level text not null check (level in ('info','urgent','danger')),
  headline text not null check (char_length(headline) between 1 and 80),
  instruction text check (char_length(instruction) <= 280),
  area jsonb check (area is null or jsonb_typeof(area) = 'object'),
  client_time timestamptz not null,
  received_at timestamptz not null default now(),
  expires_at timestamptz not null,
  state text not null default 'active' check (state in ('active','resolved','cancelled')),
  seq bigint not null default nextval('comms_seq'),
  primary key (workspace_id, id),
  check (expires_at > received_at and expires_at <= received_at + interval '24 hours'),
  check (headline !~* '(https?://|www\.)' and coalesce(instruction,'') !~* '(https?://|www\.)')
);
create index group_alerts_pull_idx on group_alerts (workspace_id, seq);

create table group_alert_recipients (
  workspace_id uuid not null,
  alert_id uuid not null,
  recipient_id text not null,
  primary key (workspace_id, alert_id, recipient_id),
  foreign key (workspace_id, alert_id) references group_alerts (workspace_id, id) on delete cascade
);

create table group_alert_responses (
  workspace_id uuid not null,
  alert_id uuid not null,
  op_id uuid not null unique,
  payload_sha256 text not null,
  responder_id text not null,
  response text not null check (response in ('taking','cannot','seen','withdraw')),
  received_at timestamptz not null default now(),
  seq bigint not null default nextval('comms_seq'),
  foreign key (workspace_id, alert_id) references group_alerts (workspace_id, id) on delete cascade
);
create index group_alert_responses_alert_idx on group_alert_responses (workspace_id, alert_id, seq);

-- Coarse, expiring status ("Jeg er OK" / "Trenger hjelp" / "Ikke hjemme"). No coordinates column, on purpose.
create table member_checkins (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id text not null,
  state text not null check (state in ('ok','need_help','away')),
  place_label text check (char_length(place_label) <= 100),
  updated_at timestamptz not null default now(),
  valid_until timestamptz not null,
  seq bigint not null default nextval('comms_seq'),
  primary key (workspace_id, user_id),
  check (valid_until > updated_at and valid_until <= updated_at + interval '24 hours')
);

-- ---------- helper functions (security definer: avoid recursive RLS) ----------
create function gc_user_is_member(ws uuid, uid text) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from memberships m where m.workspace_id = ws and m.user_id = uid) $$;
create function gc_alert_sender(ws uuid, alert uuid) returns text language sql stable security definer set search_path = public as
  $$ select sender_id from group_alerts where workspace_id = ws and id = alert $$;
create function gc_is_alert_party(ws uuid, alert uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select gc_is_member(ws) and (
       exists (select 1 from group_alerts a where a.workspace_id = ws and a.id = alert and a.sender_id = gc_current_user())
    or exists (select 1 from group_alert_recipients r where r.workspace_id = ws and r.alert_id = alert and r.recipient_id = gc_current_user())) $$;
create function gc_can_respond(ws uuid, alert uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select gc_is_member(ws)
       and exists (select 1 from group_alert_recipients r where r.workspace_id = ws and r.alert_id = alert and r.recipient_id = gc_current_user())
       and exists (select 1 from group_alerts a where a.workspace_id = ws and a.id = alert and a.state = 'active' and a.expires_at > now()) $$;

-- ---------- rate limit (server-side; the API also limits) ----------
create function gc_alert_rate_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from group_alerts where workspace_id = NEW.workspace_id and sender_id = NEW.sender_id
        and received_at > now() - interval '10 minutes' and status = NEW.status) >= 5 then
    raise exception 'alert rate limit' using errcode = 'P0001';
  end if;
  return NEW;
end $$;
create trigger group_alerts_rate before insert on group_alerts for each row execute function gc_alert_rate_limit();

-- A finished alert cannot be reopened; only `state` may change (column grant below).
create function gc_alert_state_guard() returns trigger language plpgsql as $$
begin
  if OLD.state <> 'active' then raise exception 'alert already %', OLD.state using errcode = 'P0001'; end if;
  return NEW;
end $$;
create trigger group_alerts_state before update on group_alerts for each row execute function gc_alert_state_guard();

-- ---------- row-level security ----------
alter table group_alerts enable row level security;
alter table group_alert_recipients enable row level security;
alter table group_alert_responses enable row level security;
alter table member_checkins enable row level security;

create policy ga_read on group_alerts for select using (gc_is_alert_party(workspace_id, id));
create policy ga_insert on group_alerts for insert with check (
  sender_id = gc_current_user() and gc_role(workspace_id) in ('owner','coordinator','member'));
create policy ga_update on group_alerts for update
  using (gc_is_member(workspace_id) and (sender_id = gc_current_user() or gc_role(workspace_id) in ('owner','coordinator')))
  with check (state in ('resolved','cancelled'));

create policy gar_read on group_alert_recipients for select using (gc_is_alert_party(workspace_id, alert_id));
create policy gar_insert on group_alert_recipients for insert with check (
  gc_alert_sender(workspace_id, alert_id) = gc_current_user()
  and gc_user_is_member(workspace_id, recipient_id)
  and recipient_id <> gc_current_user());

create policy gresp_read on group_alert_responses for select using (gc_is_alert_party(workspace_id, alert_id));
create policy gresp_insert on group_alert_responses for insert with check (
  responder_id = gc_current_user() and gc_can_respond(workspace_id, alert_id));

create policy mc_read on member_checkins for select using (gc_is_member(workspace_id));
create policy mc_insert on member_checkins for insert with check (user_id = gc_current_user() and gc_is_member(workspace_id));
create policy mc_update on member_checkins for update using (user_id = gc_current_user()) with check (user_id = gc_current_user() and gc_is_member(workspace_id));
create policy mc_delete on member_checkins for delete using (user_id = gc_current_user());

-- The app role never deletes alerts or responses; retention does (as gc_owner).
grant select, insert on group_alerts, group_alert_recipients, group_alert_responses to gc_app;
grant update (state) on group_alerts to gc_app;
grant select, insert, update (state, place_label, updated_at, valid_until), delete on member_checkins to gc_app;
grant usage on sequence comms_seq to gc_app;
grant execute on function gc_user_is_member(uuid, text), gc_alert_sender(uuid, uuid), gc_is_alert_party(uuid, uuid), gc_can_respond(uuid, uuid) to gc_app;

-- ---------- retention (run by the owner role from the scheduler; duration is an OWNER DECISION) ----------
create function gc_purge_communications(keep interval) returns table (alerts integer, checkins integer)
language plpgsql security definer set search_path = public as $$
declare a integer; c integer;
begin
  delete from group_alerts where received_at < now() - keep;           -- responses and recipients cascade
  get diagnostics a = row_count;
  delete from member_checkins where valid_until < now();
  get diagnostics c = row_count;
  return query select a, c;
end $$;
revoke all on function gc_purge_communications(interval) from public;
