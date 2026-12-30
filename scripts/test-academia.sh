#!/usr/bin/env bash
# Prueba los permisos de la academia en un PostgreSQL vacío. Uso: PGHOST=… PGUSER=… bash scripts/test-academia.sh
# Vuelve a crear la base de datos de prueba (por defecto `academia_test`).
set -euo pipefail
cd "$(dirname "$0")/.."
DB="${ACADEMIA_DB:-academia_test}"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
q() { psql -v ON_ERROR_STOP=1 -q -d "$DB" "$@"; }
# Lo mínimo que Supabase trae de serie, con los mismos permisos por defecto.
q <<'SQL'
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop
  if not exists (select 1 from pg_roles where rolname = r) then execute 'create role ' || r; end if; end loop; end $$;
create schema extensions; create extension citext with schema extensions;
grant usage on schema extensions to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create schema storage; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
SQL
q -f supabase/migrations/20261230000001_academia.sql
q -f supabase/tests/academia.sql
