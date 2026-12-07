-- Read-only checks for 2026-11-12-enable-rls.sql. Run each block in the Supabase SQL editor.
-- Nothing here changes data.

-- 0. Confirm the project: must return 'permits' and 'objections'.
select to_regclass('public.permits') as permits, to_regclass('public.objections') as objections;

-- 1. BEFORE: public tables with RLS off. Expect the 9 app tables; anything else needs adding to the migration.
select tablename, rowsecurity from pg_tables where schemaname = 'public' order by rowsecurity, tablename;

-- 2. BEFORE: what anon can do today. Expect rows here before the migration, none after.
select table_name, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and grantee = 'anon' order by table_name, privilege_type;

-- 3. BEFORE: Postgres version (security_invoker on views needs 15+).
select current_setting('server_version_num')::int as version_num;

-- 4. REHEARSAL: paste the whole migration between these lines and run. It ends in COMMIT, so
--    for a rehearsal replace its last COMMIT with ROLLBACK, run, and confirm no error.

-- 5. AFTER: must return no rows.
select tablename from pg_tables where schemaname = 'public' and not rowsecurity;

-- 6. AFTER: must return no rows.
select table_name, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated');

-- 7. AFTER (shell, not SQL): backend still works with its key.
--    curl -s https://final-azure-nu.vercel.app/api/permits?limit=1 | head -c 300
--    curl -s https://final-azure-nu.vercel.app/api/stats
--    Then log in on the live site and run the Indonesia sync workflow once.
