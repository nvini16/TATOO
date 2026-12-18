SELECT
    namespace.nspname AS schema_name,
    relation.relname AS table_name,
    relation.relrowsecurity AS rls_enabled,
    relation.relforcerowsecurity AS rls_forced
FROM pg_class AS relation
JOIN pg_namespace AS namespace
    ON namespace.oid = relation.relnamespace
WHERE namespace.nspname = 'public'
  AND relation.relname IN (
      'trabalhos_admin',
      'clientes',
      'agendamentos',
      'agendamento_imagens',
      'historico_agendamentos',
      'ranking_executor'
  )
  AND relation.relkind IN ('r', 'p')
ORDER BY relation.relname;

SELECT
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
      'trabalhos_admin',
      'clientes',
      'agendamentos',
      'agendamento_imagens',
      'historico_agendamentos',
      'ranking_executor'
  )
ORDER BY tablename, policyname;
