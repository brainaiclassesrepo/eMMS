#!/bin/bash
# Loads the migration + seed into a throwaway local Postgres DB (pgvector swapped for real[]) and runs RLS checks.
set -e
DB=emms_test
su postgres -c "dropdb --if-exists $DB; createdb $DB"
su postgres -c "psql -q -v ON_ERROR_STOP=1 -d $DB" < scripts/local-db-stub.sql 2>&1 | grep -v "already exists" || true
for f in supabase/migrations/*.sql; do
  sed -e 's/create extension if not exists vector;//' -e 's/vector(768)/real[]/g' \
      -e '/using hnsw/d' -e 's/1 - (c.embedding <=> query_embedding)/0::float/' -e 's/order by c.embedding <=> query_embedding/order by c.seq/' "$f" \
    | su postgres -c "psql -q -v ON_ERROR_STOP=1 -d $DB"
done
su postgres -c "psql -q -v ON_ERROR_STOP=1 -d $DB" < supabase/seed.sql
su postgres -c "psql -q -v ON_ERROR_STOP=1 -d $DB" < scripts/rls-test.sql
