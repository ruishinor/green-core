-- 010_ownership_and_deletion.sql — owner decisions of 6 December 2026 (GC-ADR-005 Amendment 5).
-- 1. Handing a group to another person: the owner offers it to a current coordinator, who accepts or
--    declines. On acceptance, in one locked transaction, the coordinator becomes the owner and the former
--    owner becomes a coordinator, so the group always has exactly one owner.
-- 2. Deleting an account with active help or check-ins: allowed after the person deliberately ends them.
--    They are closed with their own outcome, 'account_deleted', which never says help was received or
--    that someone arrived; the others are told. The account's own blockers now also include an accepted
--    check-in someone else created for it (GC-PROD-06).

alter table comm_records drop constraint comm_records_outcome_check;
alter table comm_records add constraint comm_records_outcome_check
  check (outcome in ('resolved','cancelled','aged','done','completed','declined','expired','account_deleted'));

create table ownership_offers (
  workspace_id uuid primary key references workspaces(id) on delete cascade,
  from_user text not null,
  to_user text not null,
  created_at timestamptz not null default now()
);
alter table ownership_offers enable row level security;
-- No direct access: only the functions below read or change offers.
revoke all on ownership_offers from public;

-- An offer ends when the person it is for stops being a coordinator of that group, or leaves it.
create function gc_ownership_offer_follow() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if TG_OP = 'DELETE' or NEW.role <> 'coordinator' then
    delete from ownership_offers where workspace_id = OLD.workspace_id and (to_user = OLD.user_id or from_user = OLD.user_id)
      and not (TG_OP = 'UPDATE' and NEW.role = 'owner');
  end if;
  return null;
end $$;
create trigger ownership_offer_follow after update or delete on memberships
  for each row execute function gc_ownership_offer_follow();

create function gc_offer_ownership(p_ws uuid, p_to text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare me text := gc_current_user();
begin
  perform pg_advisory_xact_lock(hashtextextended(p_ws::text, 0));
  if not exists (select 1 from memberships m join workspaces w on w.id = m.workspace_id
                 where m.workspace_id = p_ws and m.user_id = me and m.role = 'owner' and w.kind = 'shared') then
    return 'forbidden';
  end if;
  if not exists (select 1 from memberships where workspace_id = p_ws and user_id = p_to and role = 'coordinator') then
    return 'not_coordinator';
  end if;
  insert into ownership_offers (workspace_id, from_user, to_user) values (p_ws, me, p_to)
    on conflict (workspace_id) do update set from_user = excluded.from_user, to_user = excluded.to_user, created_at = now();
  return 'offered';
end $$;

create function gc_withdraw_ownership(p_ws uuid) returns text
language plpgsql volatile security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_ws::text, 0));
  delete from ownership_offers where workspace_id = p_ws and from_user = gc_current_user();
  return case when found then 'withdrawn' else 'none' end;
end $$;

create function gc_answer_ownership(p_ws uuid, p_accept boolean) returns text
language plpgsql volatile security definer set search_path = public as $$
declare me text := gc_current_user(); o ownership_offers;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_ws::text, 0));
  select * into o from ownership_offers where workspace_id = p_ws and to_user = me;
  if o is null then return 'none'; end if;
  delete from ownership_offers where workspace_id = p_ws;
  if not p_accept then return 'declined'; end if;
  -- Still the owner who offered, and still a coordinator who accepts: otherwise the offer is out of date.
  if not exists (select 1 from memberships where workspace_id = p_ws and user_id = o.from_user and role = 'owner')
     or not exists (select 1 from memberships where workspace_id = p_ws and user_id = me and role = 'coordinator') then
    return 'stale';
  end if;
  update memberships set role = 'coordinator' where workspace_id = p_ws and user_id = o.from_user;
  update memberships set role = 'owner' where workspace_id = p_ws and user_id = me;
  return 'accepted';
end $$;

-- Offers involving the signed-in account: to answer (for me) or waiting (from me), per group.
create function gc_my_ownership_offers() returns table (workspace_id uuid, name text, icon text, from_user text, from_name text, to_user text, to_name text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  return query
  select o.workspace_id, w.name, w.icon, o.from_user, fu.name, o.to_user, tu.name, o.created_at
    from ownership_offers o join workspaces w on w.id = o.workspace_id
    left join "user" fu on fu.id = o.from_user left join "user" tu on tu.id = o.to_user
   where o.to_user = gc_current_user() or o.from_user = gc_current_user();
end $$;

-- What stands in the way of deleting the signed-in account, with the arrangements named so the person can
-- open and end them. Roles: 'requester' (my help request), 'asker' (my welfare check), 'organiser' (a
-- check-in I set up), 'subject' (a check-in I agreed to, set up by someone else — GC-PROD-06), 'helper'
-- (help I agreed to give). Being a recipient or a watcher does not stand in the way.
create or replace function gc_account_deletion_blockers() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me text := gc_current_user(); owned jsonb; arrangements jsonb;
begin
  if me is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'name', w.name) order by w.name), '[]'::jsonb) into owned
    from memberships m join workspaces w on w.id = m.workspace_id
    where m.user_id = me and m.role = 'owner' and w.kind in ('shared', 'exercise');
  select coalesce(jsonb_agg(jsonb_build_object('workspaceId', a.workspace_id, 'group', a.name, 'recordId', a.id, 'kind', a.kind, 'role', a.role)
           order by a.name, a.kind, a.created_at), '[]'::jsonb) into arrangements
    from (
      select r.workspace_id, w.name, r.id, r.kind, r.created_at,
             case when r.created_by = me and r.creator_generation = m.generation then
                    case r.kind when 'help' then 'requester' when 'check' then 'asker'
                      else case when exists (select 1 from comm_parties p where p.workspace_id = r.workspace_id and p.record_id = r.id
                                             and p.user_id = me and p.role = 'subject') then 'subject' else 'organiser' end end
                  when r.kind = 'help' and r.helper = me then 'helper'
                  else 'subject' end as role
        from comm_records r
        join memberships m on m.workspace_id = r.workspace_id and m.user_id = me
        join workspaces w on w.id = r.workspace_id
       where r.state <> 'closed' and r.kind in ('help', 'check', 'plan')
         and ((r.created_by = me and r.creator_generation = m.generation)
              or (r.kind = 'help' and r.helper = me)
              or (r.kind = 'plan' and r.state = 'open' and exists (select 1 from comm_parties p where p.workspace_id = r.workspace_id
                    and p.record_id = r.id and p.user_id = me and p.role = 'subject' and p.consent = 'accepted' and p.generation = m.generation)))
    ) a;
  return jsonb_build_object('ownedGroups', owned, 'active', jsonb_array_length(arrangements), 'arrangements', arrangements);
end $$;

-- Same as 009, and an account's ownership offers go with it.
create or replace function gc_delete_account() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me text := gc_current_user(); addr text; blockers jsonb; ws uuid;
begin
  if me is null then return jsonb_build_object('result', 'none'); end if;
  for ws in select workspace_id from memberships where user_id = me order by workspace_id loop
    perform pg_advisory_xact_lock(hashtextextended(ws::text, 0));
  end loop;
  blockers := gc_account_deletion_blockers();
  if jsonb_array_length(blockers->'ownedGroups') > 0 or (blockers->>'active')::int > 0 then
    return jsonb_build_object('result', 'blocked') || blockers;
  end if;
  select email into addr from "user" where id = me;
  delete from ownership_offers where from_user = me or to_user = me;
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

revoke all on function gc_offer_ownership(uuid, text), gc_withdraw_ownership(uuid), gc_answer_ownership(uuid, boolean), gc_my_ownership_offers() from public;
grant execute on function gc_offer_ownership(uuid, text), gc_withdraw_ownership(uuid), gc_answer_ownership(uuid, boolean), gc_my_ownership_offers() to gc_app;
