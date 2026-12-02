-- Record the last replica per field; unknown historical origins remain unknown.
-- This is not authentication metadata. Existing actor provenance is unchanged.
alter table items add column field_replicas jsonb not null default '{}';
