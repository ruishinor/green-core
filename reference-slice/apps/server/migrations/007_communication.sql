-- 007_communication.sql — addressed messages, help requests, welfare checks and agreed check-ins (GC-ADR-005).
-- Run as gc_owner. Records are kept apart from the shared map op log: a record is visible only to its sender
-- and the people it names, never to the whole workspace.

-- Membership generation: a member who is removed and added again gets a new number, so an old selection
-- (or an old record) does not silently follow them into their new membership.
create sequence membership_generation_seq;
alter table memberships add column generation bigint not null default nextval('membership_generation_seq');
grant usage on sequence membership_generation_seq to gc_app;

create function gc_member_generation(ws uuid, uid text) returns bigint language sql stable security definer set search_path = public as
  $$ select generation from memberships where workspace_id = ws and user_id = uid $$;
revoke all on function gc_member_generation(uuid, text) from public;
grant execute on function gc_member_generation(uuid, text) to gc_app;

create table comm_records (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  id uuid not null,
  kind text not null check (kind in ('message','help','check','plan')),
  created_by text not null,
  creator_generation bigint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  text text not null default '' check (length(text) <= 500),
  important boolean not null default false,
  prompt text check (prompt in ('ok','arrived','checkin','need_help','arrive_by','back_by')),
  audience text[] not null,                -- the reviewed selection, in order; never grows
  state text not null check (state in ('proposed','open','closed')),
  outcome text check (outcome in ('resolved','cancelled','aged','done','completed','declined','expired')),
  closed_at timestamptz,
  closed_by text,
  revision integer not null default 1,
  schedule_rev integer not null default 0,
  due_at timestamptz,
  due_local text,                          -- the wall time with offset the person chose
  zone text,
  grace_minutes integer check (grace_minutes between 0 and 120),
  close_at timestamptz,
  notify_watchers boolean,
  helper text,
  follow_up_by text,
  location jsonb,
  context jsonb,
  primary key (workspace_id, id),
  check ((state = 'closed') = (outcome is not null))
);
create index comm_records_creator on comm_records (workspace_id, created_by, created_at desc);

create table comm_parties (
  workspace_id uuid not null,
  record_id uuid not null,
  user_id text not null,
  generation bigint not null,
  role text not null check (role in ('recipient','subject','watcher')),
  consent text not null default 'none' check (consent in ('none','invited','accepted','declined','left')),
  seen_at timestamptz,
  answer text check (answer in ('ok','arrived','back','delayed','contact_me','need_help','no_help')),
  answered_at timestamptz,
  offer text not null default 'none' check (offer in ('none','offered','withdrawn')),
  offered_at timestamptz,
  primary key (workspace_id, record_id, user_id),
  foreign key (workspace_id, record_id) references comm_records (workspace_id, id) on delete cascade
);
create index comm_parties_user on comm_parties (workspace_id, user_id);

-- Append-only history (who did what, when). Never holds message text.
create table comm_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null,
  record_id uuid not null,
  actor text,                              -- null for timed events
  action text not null,
  value text,
  at timestamptz not null default now(),
  foreign key (workspace_id, record_id) references comm_records (workspace_id, id) on delete cascade
);
create index comm_events_record on comm_events (workspace_id, record_id, id);

-- One receipt per accepted or refused command; a retry with the same op returns it.
create table comm_receipts (
  actor text not null,
  op_id uuid not null,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  digest text not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key (actor, op_id)
);

-- Durable timed work. A job belongs to one schedule revision; when the deadline moves, the old
-- revision's jobs are skipped when they come due.
create table comm_jobs (
  id bigint generated always as identity primary key,
  workspace_id uuid not null,
  record_id uuid not null,
  schedule_rev integer not null,
  purpose text not null check (purpose in ('due','missed','close','age','push')),
  target text not null default '',
  topic text not null default '',
  run_at timestamptz not null,
  expires_at timestamptz not null,
  state text not null default 'pending' check (state in ('pending','leased','done','suppressed','expired','failed')),
  fence integer not null default 0,
  lease_until timestamptz,
  attempts integer not null default 0,
  settled_at timestamptz,
  foreign key (workspace_id, record_id) references comm_records (workspace_id, id) on delete cascade,
  unique (workspace_id, record_id, schedule_rev, purpose, target, topic)
);
create index comm_jobs_due on comm_jobs (run_at, id) where state in ('pending','leased');

create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  endpoint text not null unique check (length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  created_at timestamptz not null default now(),
  last_success_at timestamptz,
  failures integer not null default 0
);
create index push_subscriptions_user on push_subscriptions (user_id);

-- ---------- Visibility ----------
-- The viewer's role on one record, or null. Requires the current membership generation.
-- 'invited' sees only the invitation and only while the agreement is not closed.
create function gc_comm_role(ws uuid, rec uuid) returns text language sql stable security definer set search_path = public as $$
  with me as (select gc_current_user() as uid, gc_member_generation(ws, gc_current_user()) as gen)
  select coalesce(
    (select 'sender' from comm_records r, me where r.workspace_id = ws and r.id = rec
       and r.created_by = me.uid and r.creator_generation = me.gen),
    (select case
       when p.role = 'recipient' then 'recipient'
       when p.role = 'subject' and p.consent in ('invited','accepted','declined') then
         case when p.consent = 'declined' then null else 'subject' end
       when p.role = 'watcher' and p.consent = 'accepted' then 'watcher'
       when p.role = 'watcher' and p.consent = 'invited' and r.state <> 'closed' then 'invited'
     end
     from comm_parties p join comm_records r on r.workspace_id = p.workspace_id and r.id = p.record_id, me
     where p.workspace_id = ws and p.record_id = rec and p.user_id = me.uid and p.generation = me.gen))
$$;
create function gc_comm_is_sender(ws uuid, rec uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from comm_records r where r.workspace_id = ws and r.id = rec and r.created_by = gc_current_user()
       and r.creator_generation = gc_member_generation(ws, gc_current_user())) $$;
revoke all on function gc_comm_role(uuid, uuid), gc_comm_is_sender(uuid, uuid) from public;
grant execute on function gc_comm_role(uuid, uuid), gc_comm_is_sender(uuid, uuid) to gc_app;

alter table comm_records enable row level security;
alter table comm_parties enable row level security;
alter table comm_events enable row level security;
alter table comm_receipts enable row level security;
alter table comm_jobs enable row level security;
alter table push_subscriptions enable row level security;

create policy comm_records_read on comm_records for select using (gc_comm_role(workspace_id, id) is not null);
create policy comm_records_insert on comm_records for insert with check (
  created_by = gc_current_user() and creator_generation = gc_member_generation(workspace_id, gc_current_user()));
create policy comm_records_update on comm_records for update
  using (gc_comm_role(workspace_id, id) is not null)
  with check (created_by = created_by);
-- Your own row always; everyone's rows only for the sender, the person checking in and accepted contacts.
create policy comm_parties_read on comm_parties for select using (
  (user_id = gc_current_user() and generation = gc_member_generation(workspace_id, gc_current_user()))
  or gc_comm_role(workspace_id, record_id) in ('sender','subject','watcher'));
create policy comm_parties_insert on comm_parties for insert with check (gc_comm_is_sender(workspace_id, record_id)
  and generation = gc_member_generation(workspace_id, user_id));
create policy comm_parties_update on comm_parties for update
  using (user_id = gc_current_user() and generation = gc_member_generation(workspace_id, gc_current_user()))
  with check (user_id = gc_current_user());
create policy comm_events_read on comm_events for select using (gc_comm_role(workspace_id, record_id) in ('sender','subject','watcher')
  or actor = gc_current_user());
create policy comm_events_insert on comm_events for insert with check (actor = gc_current_user() and gc_is_member(workspace_id));
create policy comm_receipts_own on comm_receipts for all using (actor = gc_current_user())
  with check (actor = gc_current_user() and gc_is_member(workspace_id));
create policy comm_jobs_insert on comm_jobs for insert with check (gc_comm_role(workspace_id, record_id) is not null);
create policy push_own on push_subscriptions for all using (user_id = gc_current_user()) with check (user_id = gc_current_user());

grant select, insert, update on comm_records, comm_parties to gc_app;
grant select, insert on comm_events, comm_receipts to gc_app;
grant insert on comm_jobs to gc_app;
grant select, insert, update, delete on push_subscriptions to gc_app;

-- ---------- Timed work ----------
-- Database-only jobs (due reminder, missed-answer notice, closing). Called by the server's worker loop as
-- gc_app; runs as owner so it can see every workspace, and re-checks the current record before acting.
create function gc_comm_run_jobs(p_limit integer) returns integer language plpgsql volatile security definer
set search_path = public as $$
declare j record; r record; n integer := 0; pending_answer boolean;
begin
  for j in select * from comm_jobs where state = 'pending' and purpose <> 'push' and run_at <= now()
           order by run_at, id for update skip locked limit p_limit loop
    n := n + 1;
    select * into r from comm_records where workspace_id = j.workspace_id and id = j.record_id for update;
    if r.state = 'closed' or r.schedule_rev <> j.schedule_rev then
      update comm_jobs set state = 'suppressed', settled_at = now() where id = j.id; continue;
    end if;
    if j.expires_at <= now() then
      update comm_jobs set state = 'expired', settled_at = now() where id = j.id; continue;
    end if;
    select not exists (select 1 from comm_parties p where p.workspace_id = r.workspace_id and p.record_id = r.id
      and p.role = 'subject' and p.answer in ('arrived','back','ok')) into pending_answer;
    if j.purpose = 'close' and r.state = 'proposed' then
      update comm_records set state = 'closed', outcome = 'expired', closed_at = now(), revision = revision + 1, updated_at = now()
        where workspace_id = r.workspace_id and id = r.id;
      insert into comm_events (workspace_id, record_id, actor, action) values (r.workspace_id, r.id, null, 'expired');
    elsif j.purpose = 'due' and r.state = 'open' and pending_answer then
      insert into comm_jobs (workspace_id, record_id, schedule_rev, purpose, target, topic, run_at, expires_at)
        select r.workspace_id, r.id, r.schedule_rev, 'push', p.user_id, 'due', now(), now() + interval '30 minutes'
        from comm_parties p where p.workspace_id = r.workspace_id and p.record_id = r.id and p.role = 'subject'
        on conflict do nothing;
    elsif j.purpose = 'missed' and r.state = 'open' and pending_answer then
      insert into comm_events (workspace_id, record_id, actor, action) values (r.workspace_id, r.id, null, 'missed');
      if r.notify_watchers then
        insert into comm_jobs (workspace_id, record_id, schedule_rev, purpose, target, topic, run_at, expires_at)
          select r.workspace_id, r.id, r.schedule_rev, 'push', p.user_id, 'missed', now(), now() + interval '1 hour'
          from comm_parties p where p.workspace_id = r.workspace_id and p.record_id = r.id and p.role = 'watcher'
            and p.consent = 'accepted' and p.generation = gc_member_generation(p.workspace_id, p.user_id)
          on conflict do nothing;
      end if;
    elsif j.purpose = 'close' and r.state = 'open' and pending_answer then
      update comm_records set state = 'closed', outcome = 'expired', closed_at = now(), revision = revision + 1, updated_at = now()
        where workspace_id = r.workspace_id and id = r.id;
      insert into comm_events (workspace_id, record_id, actor, action) values (r.workspace_id, r.id, null, 'expired');
    elsif j.purpose = 'age' and r.state = 'open' then
      update comm_records set state = 'closed', outcome = 'aged', closed_at = now(), revision = revision + 1, updated_at = now()
        where workspace_id = r.workspace_id and id = r.id;
      insert into comm_events (workspace_id, record_id, actor, action) values (r.workspace_id, r.id, null, 'aged');
    else
      update comm_jobs set state = 'suppressed', settled_at = now() where id = j.id; continue;
    end if;
    update comm_jobs set state = 'done', settled_at = now() where id = j.id;
  end loop;
  return n;
end $$;

-- Push delivery: claim a lease (fence + 1) and return the target's subscriptions. The caller sends with no
-- open transaction, then settles with the same fence. A stalled worker's late settle is refused.
create function gc_comm_claim_push(p_limit integer, p_lease_seconds integer)
returns table (job_id bigint, fence integer, user_id text, topic text, ttl integer, endpoint text, p256dh text, auth text)
language plpgsql volatile security definer set search_path = public as $$
declare j record; r record; visible boolean;
begin
  for j in select * from comm_jobs c where c.purpose = 'push' and c.run_at <= now()
             and (c.state = 'pending' or (c.state = 'leased' and c.lease_until <= now()))
           order by c.run_at, c.id for update skip locked limit p_limit loop
    if j.expires_at <= now() or j.attempts >= 5 then
      update comm_jobs set state = case when j.attempts >= 5 then 'failed' else 'expired' end, settled_at = now() where id = j.id; continue;
    end if;
    select * into r from comm_records where workspace_id = j.workspace_id and id = j.record_id;
    select exists (select 1 from comm_parties p where p.workspace_id = j.workspace_id and p.record_id = j.record_id
        and p.user_id = j.target and p.generation = gc_member_generation(j.workspace_id, j.target)
        and (p.role in ('recipient','subject') or p.consent = 'accepted'))
      or (r.created_by = j.target and r.creator_generation = gc_member_generation(j.workspace_id, j.target))
      into visible;
    if not visible or r.schedule_rev <> j.schedule_rev or (r.state = 'closed' and j.topic not in ('closed')) then
      update comm_jobs set state = 'suppressed', settled_at = now() where id = j.id; continue;
    end if;
    if not exists (select 1 from push_subscriptions s where s.user_id = j.target) then
      update comm_jobs set state = 'suppressed', settled_at = now() where id = j.id; continue;
    end if;
    update comm_jobs set state = 'leased', fence = comm_jobs.fence + 1, attempts = attempts + 1,
      lease_until = least(j.expires_at, now() + make_interval(secs => p_lease_seconds)) where id = j.id;
    return query select j.id, j.fence + 1, j.target, j.topic,
      greatest(1, extract(epoch from (j.expires_at - now()))::integer), s.endpoint, s.p256dh, s.auth
      from push_subscriptions s where s.user_id = j.target;
  end loop;
end $$;

create function gc_comm_settle_push(p_job bigint, p_fence integer, p_outcome text, p_gone text[], p_ok text[])
returns boolean language plpgsql volatile security definer set search_path = public as $$
declare j record;
begin
  select * into j from comm_jobs where id = p_job for update;
  if not found or j.fence <> p_fence or j.state <> 'leased' then return false; end if;
  delete from push_subscriptions where user_id = j.target and endpoint = any(coalesce(p_gone, '{}'));
  update push_subscriptions set last_success_at = now(), failures = 0 where user_id = j.target and endpoint = any(coalesce(p_ok, '{}'));
  update comm_jobs set settled_at = now(), lease_until = null,
    state = case p_outcome when 'sent' then 'done' when 'retry' then 'pending' else 'failed' end,
    run_at = case p_outcome when 'retry' then now() + make_interval(secs => 15 * j.attempts) else run_at end
    where id = p_job;
  return true;
end $$;

-- Counts for the generic notification text, for the signed-in account only.
create function gc_comm_push_summary() returns table (help integer, other integer)
language sql stable security definer set search_path = public as $$
  select
    count(*) filter (where r.kind = 'help')::integer,
    count(*) filter (where r.kind <> 'help')::integer
  from comm_parties p join comm_records r on r.workspace_id = p.workspace_id and r.id = p.record_id
  where p.user_id = gc_current_user() and p.generation = gc_member_generation(p.workspace_id, p.user_id)
    and r.state <> 'closed' and (r.kind <> 'message' or p.seen_at is null)
    and (p.role in ('recipient','subject') or p.consent in ('accepted','invited'))
$$;

-- ---------- Retention ----------
-- Bounded cleanup called by the worker. Never touches an open help request, an open check or an open
-- agreement. Events, parties and jobs of a deleted record go with it (cascade).
create index comm_records_closed on comm_records (closed_at) where state = 'closed';
create index comm_records_messages on comm_records (created_at) where kind = 'message';
create index comm_receipts_created on comm_receipts (created_at);
create function gc_comm_purge(p_limit integer, p_message_days integer, p_check_days integer, p_plan_days integer,
  p_help_days integer, p_job_days integer, p_receipt_days integer) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare n integer := 0; c integer;
begin
  delete from comm_records where (workspace_id, id) in (
    select r.workspace_id, r.id from comm_records r
    where (r.kind = 'message' and r.created_at < now() - make_interval(days => p_message_days))
       or (r.state = 'closed' and r.kind = 'check' and r.closed_at < now() - make_interval(days => p_check_days))
       or (r.state = 'closed' and r.kind = 'plan' and r.closed_at < now() - make_interval(days => p_plan_days))
       or (r.state = 'closed' and r.kind = 'help' and r.closed_at < now() - make_interval(days => p_help_days))
    limit p_limit for update skip locked);
  get diagnostics c = row_count; n := n + c;
  delete from comm_jobs where id in (
    select j.id from comm_jobs j where j.state in ('done','suppressed','expired','failed')
      and j.settled_at < now() - make_interval(days => p_job_days) limit p_limit for update skip locked);
  get diagnostics c = row_count; n := n + c;
  delete from comm_receipts where (actor, op_id) in (
    select x.actor, x.op_id from comm_receipts x where x.created_at < now() - make_interval(days => p_receipt_days)
    limit p_limit for update skip locked);
  get diagnostics c = row_count; n := n + c;
  return n;
end $$;

revoke all on function gc_comm_run_jobs(integer), gc_comm_claim_push(integer, integer),
  gc_comm_settle_push(bigint, integer, text, text[], text[]), gc_comm_push_summary(),
  gc_comm_purge(integer, integer, integer, integer, integer, integer, integer) from public;
grant execute on function gc_comm_run_jobs(integer), gc_comm_claim_push(integer, integer),
  gc_comm_settle_push(bigint, integer, text, text[], text[]), gc_comm_push_summary(),
  gc_comm_purge(integer, integer, integer, integer, integer, integer, integer) to gc_app;

-- Revision bump after a command. Allowed for the sender and anyone the record names, whatever their
-- consent, so that declining or leaving still advances the revision everyone else reads.
create function gc_comm_touch(ws uuid, rec uuid) returns integer language sql volatile security definer set search_path = public as $$
  update comm_records r set revision = revision + 1, updated_at = now()
  where r.workspace_id = ws and r.id = rec and (r.created_by = gc_current_user() or exists (
    select 1 from comm_parties p where p.workspace_id = ws and p.record_id = rec and p.user_id = gc_current_user()))
  returning r.revision
$$;
revoke all on function gc_comm_touch(uuid, uuid) from public;
grant execute on function gc_comm_touch(uuid, uuid) to gc_app;

-- A browser's push endpoint can belong to only one account. When another account registers the same
-- endpoint on a shared device, the previous account's row is removed (it could otherwise receive cues
-- for the new account, or the reverse).
create function gc_push_claim_endpoint(p_endpoint text) returns void language sql volatile security definer set search_path = public as
  $$ delete from push_subscriptions where endpoint = p_endpoint and user_id <> gc_current_user() $$;
revoke all on function gc_push_claim_endpoint(text) from public;
grant execute on function gc_push_claim_endpoint(text) to gc_app;
