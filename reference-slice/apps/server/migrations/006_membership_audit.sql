-- Synthetic reference audit; no retention or operational clearance implied.
-- Store only membership transitions, never email, session tokens or item payloads.
create table membership_audit (
  event_id bigint generated always as identity primary key,
  workspace_id uuid not null,
  subject_id text not null,
  actor_id text,
  action text not null check (action in ('added','role_changed','removed')),
  old_role text,
  new_role text,
  recorded_at timestamptz not null default clock_timestamp()
);
create index membership_audit_workspace_event on membership_audit (workspace_id, event_id desc);
alter table membership_audit enable row level security;
create policy membership_audit_owner_read on membership_audit for select
  using (gc_role(workspace_id) = 'owner');
grant select on membership_audit to gc_app;

create function gc_record_membership_audit() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $membership_audit$
begin
  if TG_OP = 'INSERT' then
    insert into public.membership_audit (workspace_id, subject_id, actor_id, action, new_role)
      values (NEW.workspace_id, NEW.user_id, public.gc_current_user(), 'added', NEW.role);
  elsif TG_OP = 'UPDATE' then
    if OLD.role is distinct from NEW.role then
      insert into public.membership_audit (workspace_id, subject_id, actor_id, action, old_role, new_role)
        values (NEW.workspace_id, NEW.user_id, public.gc_current_user(), 'role_changed', OLD.role, NEW.role);
    end if;
  elsif TG_OP = 'DELETE' then
    insert into public.membership_audit (workspace_id, subject_id, actor_id, action, old_role)
      values (OLD.workspace_id, OLD.user_id, public.gc_current_user(), 'removed', OLD.role);
  end if;
  return null;
end;
$membership_audit$;
revoke all on function gc_record_membership_audit() from public;
create trigger membership_audit_change after insert or update or delete on memberships
for each row execute function gc_record_membership_audit();
