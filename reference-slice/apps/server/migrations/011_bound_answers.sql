-- 011_bound_answers.sql — answers bound to what the person reviewed (GC-PROD-10).
-- An ownership offer gets its own identity, renewed whenever the offer is made again. Accepting or
-- declining names the offer that was shown; an offer that was withdrawn, replaced or made again since is
-- out of date ('stale') and is left as it is, so a late answer can never accept or remove a newer offer.

alter table ownership_offers add column id uuid not null default gen_random_uuid();

create or replace function gc_offer_ownership(p_ws uuid, p_to text) returns text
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
    on conflict (workspace_id) do update set from_user = excluded.from_user, to_user = excluded.to_user,
      created_at = now(), id = gen_random_uuid();
  return 'offered';
end $$;

drop function gc_answer_ownership(uuid, boolean);
create function gc_answer_ownership(p_ws uuid, p_offer uuid, p_accept boolean) returns text
language plpgsql volatile security definer set search_path = public as $$
declare me text := gc_current_user(); o ownership_offers;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_ws::text, 0));
  select * into o from ownership_offers where workspace_id = p_ws and to_user = me;
  -- Withdrawn, or now for someone else: there is nothing of this person's to answer.
  if o is null then return 'none'; end if;
  -- Made again since it was shown: the answer is out of date, and the newer offer stays as it is.
  if o.id <> p_offer then return 'stale'; end if;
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

drop function gc_my_ownership_offers();
create function gc_my_ownership_offers() returns table (id uuid, workspace_id uuid, name text, icon text, from_user text, from_name text, to_user text, to_name text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  return query
  select o.id, o.workspace_id, w.name, w.icon, o.from_user, fu.name, o.to_user, tu.name, o.created_at
    from ownership_offers o join workspaces w on w.id = o.workspace_id
    left join "user" fu on fu.id = o.from_user left join "user" tu on tu.id = o.to_user
   where o.to_user = gc_current_user() or o.from_user = gc_current_user();
end $$;

revoke all on function gc_answer_ownership(uuid, uuid, boolean), gc_my_ownership_offers() from public;
grant execute on function gc_answer_ownership(uuid, uuid, boolean), gc_my_ownership_offers() to gc_app;
