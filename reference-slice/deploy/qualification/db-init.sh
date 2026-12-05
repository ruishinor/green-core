#!/bin/sh
# Runs once, when the database volume is first created. Passwords come from the environment
# (qualification.env), never from this file. Same roles as scripts/dev-db-setup.sql.
set -eu
psql -v ON_ERROR_STOP=1 -U postgres -v owner_pw="$GC_DB_OWNER_PASSWORD" -v app_pw="$GC_DB_APP_PASSWORD" <<'SQL'
create role gc_owner login password :'owner_pw';
create role gc_app login password :'app_pw' nosuperuser nocreatedb nocreaterole nobypassrls;
create database greencore owner gc_owner;
\connect greencore
create extension if not exists postgis;
create extension if not exists pgcrypto;
SQL
