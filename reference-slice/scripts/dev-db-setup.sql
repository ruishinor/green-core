-- Green Core — local development database bootstrap. Run ONCE as a PostgreSQL superuser:
--   psql -U postgres -v ON_ERROR_STOP=1 -v dbname=greencore -f scripts/dev-db-setup.sql
-- Creates two roles (owner runs migrations; app is what the server connects as, subject to RLS),
-- the database, and the PostGIS extension (PostGIS is not a "trusted" extension, so a superuser must create it).
-- DEV PASSWORDS ONLY. Production uses generated secrets (Volume 11).
select 'create role gc_owner login password ''gc_owner_dev'''
  where not exists (select 1 from pg_roles where rolname = 'gc_owner') \gexec
select 'create role gc_app login password ''gc_app_dev'' nosuperuser nocreatedb nocreaterole nobypassrls'
  where not exists (select 1 from pg_roles where rolname = 'gc_app') \gexec
select format('create database %I owner gc_owner', :'dbname')
  where not exists (select 1 from pg_database where datname = :'dbname') \gexec
\connect :dbname
create extension if not exists postgis;
create extension if not exists pgcrypto;
