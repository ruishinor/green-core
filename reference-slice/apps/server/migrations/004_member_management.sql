-- Bound member management to owners and non-owner targets. Column-level
-- privilege prevents changing workspace/user identity through an UPDATE.
revoke update on memberships from gc_app;
grant update (role), delete on memberships to gc_app;
create policy mem_owner_update on memberships for update
  using (gc_role(workspace_id) = 'owner' and role <> 'owner')
  with check (gc_role(workspace_id) = 'owner' and role in ('coordinator','member','viewer'));
create policy mem_owner_delete on memberships for delete
  using (gc_role(workspace_id) = 'owner' and role <> 'owner');
