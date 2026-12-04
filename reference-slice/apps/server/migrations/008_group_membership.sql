-- 008_group_membership.sql — optional shared groups people join by choice (GC-ADR-005, amendment 1).
-- An invitation to an existing account no longer adds it at once: the person accepts or declines.
-- Signing up through an invitation still accepts it (the invitation is why the account exists).
-- Functions that read "user" are plpgsql: Better Auth creates that table after the SQL migrations run.

alter table workspaces add column icon text not null default 'people' check (icon in ('people','home','shield'));
alter table invitations add column declined_at timestamptz;

create or replace function gc_has_invitation(p_email text) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from invitations where lower(email) = lower(p_email) and accepted_at is null
                    and declined_at is null and expires_at > now()) $$;
create or replace function gc_accept_invitations(p_email text, p_user_id text) returns integer language sql volatile security definer set search_path = public as $$
  with acc as (update invitations set accepted_at = now()
               where lower(email) = lower(p_email) and accepted_at is null and declined_at is null and expires_at > now()
               returning workspace_id, role, invited_by),
       ins as (insert into memberships (workspace_id, user_id, role, added_by)
               select workspace_id, p_user_id, role, invited_by from acc on conflict do nothing returning 1)
  select count(*)::int from ins $$;

-- Open invitations addressed to the signed-in account's e-mail address.
create function gc_my_invitations()
returns table (id uuid, workspace_id uuid, workspace_name text, workspace_icon text, invited_by_name text, expires_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  return query
    select i.id, w.id, w.name, w.icon, coalesce(nullif(u2.name, ''), '—'), i.expires_at
    from invitations i
    join workspaces w on w.id = i.workspace_id and w.kind = 'shared'
    join "user" u on u.id = gc_current_user() and lower(u.email) = lower(i.email)
    left join "user" u2 on u2.id = i.invited_by
    where i.accepted_at is null and i.declined_at is null and i.expires_at > now()
      and not exists (select 1 from memberships m where m.workspace_id = i.workspace_id and m.user_id = gc_current_user())
    order by i.created_at;
end $$;

-- Accept or decline one invitation. Takes the workspace lock first (the same order as the invitation and
-- member routes), then re-reads the invitation. Returns the workspace, or null when there is nothing to answer.
create function gc_answer_invitation(p_id uuid, p_accept boolean) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare ws uuid; i record; me text := gc_current_user();
begin
  if me is null then return null; end if;
  select workspace_id into ws from invitations where id = p_id;
  if ws is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(ws::text, 0));
  select inv.* into i from invitations inv join "user" u on u.id = me and lower(u.email) = lower(inv.email)
    where inv.id = p_id and inv.accepted_at is null and inv.declined_at is null and inv.expires_at > now() for update of inv;
  if not found then return null; end if;
  if p_accept then
    update invitations set accepted_at = now() where id = p_id;
    insert into memberships (workspace_id, user_id, role, added_by) values (i.workspace_id, me, i.role, i.invited_by)
      on conflict do nothing;
  else
    update invitations set declined_at = now() where id = p_id;
  end if;
  return i.workspace_id;
end $$;

-- Leave a shared group. The owner cannot leave (they delete the group instead).
create function gc_leave_workspace(p_ws uuid) returns text
language plpgsql volatile security definer set search_path = public as $$
declare r text; k text;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_ws::text, 0));
  select m.role, w.kind into r, k from memberships m join workspaces w on w.id = m.workspace_id
    where m.workspace_id = p_ws and m.user_id = gc_current_user();
  if r is null or k <> 'shared' then return 'not_member'; end if;
  if r = 'owner' then return 'owner'; end if;
  delete from memberships where workspace_id = p_ws and user_id = gc_current_user();
  return 'left';
end $$;

-- Delete a shared group and everything in it (cascade). Owner only.
create function gc_delete_workspace(p_ws uuid) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_ws::text, 0));
  if not exists (select 1 from memberships m join workspaces w on w.id = m.workspace_id
                 where m.workspace_id = p_ws and m.user_id = gc_current_user() and m.role = 'owner' and w.kind = 'shared') then
    return false;
  end if;
  delete from workspaces where id = p_ws;
  return true;
end $$;

revoke all on function gc_my_invitations(), gc_answer_invitation(uuid, boolean), gc_leave_workspace(uuid), gc_delete_workspace(uuid) from public;
grant execute on function gc_my_invitations(), gc_answer_invitation(uuid, boolean), gc_leave_workspace(uuid), gc_delete_workspace(uuid) to gc_app;
