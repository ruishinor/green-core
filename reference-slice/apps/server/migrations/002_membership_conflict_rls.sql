-- Preserve the original migration. Match membership grants to the API role allowlist.
-- The bootstrap exception is restricted to the creating user's own owner membership.
drop policy mem_write on memberships;
create policy mem_write on memberships for insert with check (
  (gc_role(workspace_id) in ('owner','coordinator') and role in ('coordinator','member','viewer') and added_by = gc_current_user())
  or (user_id = gc_current_user() and role = 'owner' and added_by = gc_current_user()
      and not gc_is_member(workspace_id)
      and exists (select 1 from workspaces w where w.id = workspace_id and w.created_by = gc_current_user()))
);
-- Viewers are read-only. Do not permit them to inject conflict records at the database boundary.
drop policy conf_insert on conflicts;
create policy conf_insert on conflicts for insert with check (
  gc_role(workspace_id) in ('owner','coordinator','member') and actor = gc_current_user()
);
