-- Mide con EXPLAIN ANALYZE las consultas de usuarios con y sin su índice.
--   docker compose exec -T postgres psql -U usuarios -d usuarios < db/usuarios/medir-indices.sql
--
-- Con pocas filas PostgreSQL lee la tabla entera aunque haya índice, porque es
-- más rápido. Por eso crea 200 gestores con 500 usuarios cada uno. Todo va en
-- una transacción que termina en ROLLBACK: no deja datos ni borra índices. Úsalo
-- solo en desarrollo, porque mientras dura bloquea las tablas.
\set ON_ERROR_STOP on
\set gestor '''70000007-0000-4000-8000-000000000000'''
BEGIN;

INSERT INTO usuarios (id, email, hash_contrasena, rol, estado, gestor_id, nombre, apellidos)
SELECT gen_random_uuid(), format('medida-%s@example.com', n), repeat('x', 60), 'USUARIO', 'ACTIVO',
  format('7000%s-0000-4000-8000-000000000000', lpad((n % 200)::text, 4, '0'))::uuid, 'Nombre', 'Apellidos'
FROM generate_series(1, 100000) AS n;

INSERT INTO codigos_activacion (id, codigo, gestor_id, emitido_en, caduca_en)
SELECT gen_random_uuid(), lpad(n::text, 8, '0'),
  format('7000%s-0000-4000-8000-000000000000', lpad((n % 200)::text, 4, '0'))::uuid,
  now(), now() + interval '7 days'
FROM generate_series(1, 100000) AS n;
ANALYZE usuarios, codigos_activacion;

\echo '== Usuarios de un gestor, con idx_usuarios_gestor'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM usuarios WHERE gestor_id = :gestor;
\echo '== Códigos de un gestor, con IDX_codigos_activacion_gestor'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM codigos_activacion WHERE gestor_id = :gestor;
\echo '== Cuenta de un email, con uq_usuarios_email'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM usuarios WHERE email = 'medida-7@example.com';

DROP INDEX idx_usuarios_gestor, "IDX_codigos_activacion_gestor", uq_usuarios_email;

\echo '== Usuarios de un gestor, sin índice'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM usuarios WHERE gestor_id = :gestor;
\echo '== Códigos de un gestor, sin índice'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM codigos_activacion WHERE gestor_id = :gestor;
\echo '== Cuenta de un email, sin índice'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM usuarios WHERE email = 'medida-7@example.com';

ROLLBACK;
