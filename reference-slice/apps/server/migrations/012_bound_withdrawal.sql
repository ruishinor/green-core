-- GC-PROD-10: withdrawing, like answering, must name the offer that was shown.
-- Remove the old workspace-only entry point; older clients must refresh rather than withdraw a newer offer.
drop function gc_withdraw_ownership(uuid);
create function gc_withdraw_ownership(p_ws uuid, p_offer uuid) returns text
language plpgsql volatile security definer set search_path = public as $$
declare me text := gc_current_user(); o ownership_offers;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_ws::text, 0));
  select * into o from ownership_offers where workspace_id = p_ws and from_user = me;
  if o is null or not exists (
    select 1 from memberships where workspace_id = p_ws and user_id = me and role = 'owner'
  ) then return 'none'; end if;
  if o.id <> p_offer then return 'stale'; end if;
  delete from ownership_offers where workspace_id = p_ws and id = p_offer and from_user = me;
  return case when found then 'withdrawn' else 'none' end;
end $$;
revoke all on function gc_withdraw_ownership(uuid, uuid) from public;
grant execute on function gc_withdraw_ownership(uuid, uuid) to gc_app;
