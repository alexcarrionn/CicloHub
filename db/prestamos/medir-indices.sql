-- Mide con EXPLAIN ANALYZE las consultas de prestamos con y sin su índice.
--   docker compose exec -T postgres psql -U prestamos -d prestamos < db/prestamos/medir-indices.sql
--
-- Con pocas filas PostgreSQL lee la tabla entera aunque haya índice, porque es
-- más rápido. Por eso crea 200 gestores con 500 bicis y 500 usuarios cada uno, y
-- 300 000 alquileres: tres terminados por usuario, salvo 2000 que siguen abiertos.
-- Todo va en una transacción que termina en ROLLBACK: no deja datos ni borra
-- índices. Úsalo solo en desarrollo, porque mientras dura bloquea las tablas.
\set ON_ERROR_STOP on
\set gestor '''70000007-0000-4000-8000-000000000000'''
\set usuario '''73000007-0000-4000-8000-000000000000'''
\set bici '''71000007-0000-4000-8000-000000000000'''
BEGIN;

INSERT INTO bicicletas_alquilables (id, gestor_id, estado)
SELECT format('71%s-0000-4000-8000-000000000000', lpad(n::text, 6, '0'))::uuid,
  format('7000%s-0000-4000-8000-000000000000', lpad((n % 200)::text, 4, '0'))::uuid,
  'DISPONIBLE'
FROM generate_series(1, 100000) AS n;

-- La bici y el usuario n son del mismo gestor. Los de los días 2 y 9 están
-- terminados; los de hace una hora siguen abiertos en las 2000 primeras bicis
INSERT INTO alquileres (id, bicicleta_id, usuario_id, gestor_id, fecha_inicio, fecha_fin)
SELECT gen_random_uuid(),
  format('71%s-0000-4000-8000-000000000000', lpad(n::text, 6, '0'))::uuid,
  format('73%s-0000-4000-8000-000000000000', lpad(n::text, 6, '0'))::uuid,
  format('7000%s-0000-4000-8000-000000000000', lpad((n % 200)::text, 4, '0'))::uuid,
  now() - hace,
  CASE WHEN hace = interval '1 hour' AND n <= 2000 THEN NULL ELSE now() - hace + interval '30 minutes' END
FROM (VALUES (interval '9 days'), (interval '2 days'), (interval '1 hour')) AS dias (hace)
CROSS JOIN generate_series(1, 100000) AS n;
ANALYZE bicicletas_alquilables, alquileres;

\echo '== Uso de un usuario en 7 días, con IDX_alquileres_gestor_usuario_inicio'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM alquileres
WHERE gestor_id = :gestor AND usuario_id = :usuario
  AND fecha_inicio >= now() - interval '7 days' AND fecha_fin IS NOT NULL;
\echo '== Alquiler abierto de una bici, con UQ_alquileres_bicicleta_activa'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM alquileres WHERE bicicleta_id = :bici AND fecha_fin IS NULL;
\echo '== Bicis de un gestor, con IDX_bicicletas_alquilables_gestor_id'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM bicicletas_alquilables WHERE gestor_id = :gestor;

DROP INDEX "IDX_alquileres_gestor_usuario_inicio", "UQ_alquileres_bicicleta_activa",
  "IDX_bicicletas_alquilables_gestor_id";

\echo '== Uso de un usuario en 7 días, sin índice'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM alquileres
WHERE gestor_id = :gestor AND usuario_id = :usuario
  AND fecha_inicio >= now() - interval '7 days' AND fecha_fin IS NOT NULL;
\echo '== Alquiler abierto de una bici, sin índice'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM alquileres WHERE bicicleta_id = :bici AND fecha_fin IS NULL;
\echo '== Bicis de un gestor, sin índice'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM bicicletas_alquilables WHERE gestor_id = :gestor;

ROLLBACK;
