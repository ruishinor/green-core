-- 009_account_deletion.sql — delete one's own account (completion of the shared-content milestone, GC-ADR-005 A30).
-- What goes: the sign-in (user, credentials, sessions), device notification subscriptions, memberships
-- (as if the person left each group), open invitations to the account's address, and server workspaces of
-- kind 'personal' it created. What stays with each group: what the person deliberately shared there (map
-- copies, messages, answers), under the group's existing retention (A7, A27); a removed membership's
-- records become inert because the membership generation no longer matches.
-- What blocks: owning a shared or exercise workspace (no ownership handover exists; the owner deletes the
-- group or keeps the account) and open help requests or check-ins the person started or agreed to help
-- with (active assistance is never deleted automatically). The caller re-checks the password first.
-- plpgsql: Better Auth creates "user", "session" and "account" after the SQL migrations run.

create function gc_account_deletion_blockers() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me text := gc_current_user(); owned jsonb; active int;
begin
  if me is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'name', w.name) order by w.name), '[]'::jsonb) into owned
    from memberships m join workspaces w on w.id = m.workspace_id
    where m.user_id = me and m.role = 'owner' and w.kind in ('shared', 'exercise');
  select count(*)::int into active from comm_records r
    join memberships m on m.workspace_id = r.workspace_id and m.user_id = me
    where r.state <> 'closed' and r.kind in ('help', 'check', 'plan')
      and ((r.created_by = me and r.creator_generation = m.generation) or (r.kind = 'help' and r.helper = me));
  return jsonb_build_object('ownedGroups', owned, 'active', active);
end $$;

create function gc_delete_account() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me text := gc_current_user(); addr text; blockers jsonb; ws uuid;
begin
  if me is null then return jsonb_build_object('result', 'none'); end if;
  -- Same lock order as membership changes: every workspace of the account, in id order.
  for ws in select workspace_id from memberships where user_id = me order by workspace_id loop
    perform pg_advisory_xact_lock(hashtextextended(ws::text, 0));
  end loop;
  blockers := gc_account_deletion_blockers();
  if jsonb_array_length(blockers->'ownedGroups') > 0 or (blockers->>'active')::int > 0 then
    return jsonb_build_object('result', 'blocked') || blockers;
  end if;
  select email into addr from "user" where id = me;
  delete from push_subscriptions where user_id = me;
  delete from workspaces where kind = 'personal' and created_by = me;
  delete from memberships where user_id = me;
  if addr is not null then
    update invitations set expires_at = least(expires_at, now()) where lower(email) = lower(addr) and accepted_at is null;
  end if;
  delete from "session" where "userId" = me;
  delete from "account" where "userId" = me;
  delete from "user" where id = me;
  return jsonb_build_object('result', 'deleted');
end $$;

revoke all on function gc_account_deletion_blockers(), gc_delete_account() from public;
grant execute on function gc_account_deletion_blockers(), gc_delete_account() to gc_app;
