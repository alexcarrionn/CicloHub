-- Mide con EXPLAIN ANALYZE las consultas de estaciones-bici con y sin su índice.
--   docker compose exec -T postgres psql -U estaciones_bici -d estaciones_bici < db/estaciones-bici/medir-indices.sql
--
-- Con pocas filas PostgreSQL lee la tabla entera aunque haya índice, porque es
-- más rápido. Por eso crea 200 gestores con 50 estaciones y 500 bicis cada uno.
-- Todo va en una transacción que termina en ROLLBACK: no deja datos ni borra
-- índices. Úsalo solo en desarrollo, porque mientras dura bloquea las tablas.
\set ON_ERROR_STOP on
\set gestor '''70000007-0000-4000-8000-000000000000'''
\set bici '''71000007-0000-4000-8000-000000000000'''
BEGIN;

INSERT INTO estaciones (id, gestor_id, nombre, codigo_postal, latitud, longitud, capacidad, estado)
SELECT format('72%s-0000-4000-8000-000000000000', lpad(n::text, 6, '0'))::uuid,
  format('7000%s-0000-4000-8000-000000000000', lpad((n % 200)::text, 4, '0')),
  'Calle de prueba', '30001', 38, -1, 10, 'ACTIVA'
FROM generate_series(1, 10000) AS n;

INSERT INTO bicicletas (id, gestor_id, codigo_bicicleta, modelo, estado, fecha_alta)
SELECT format('71%s-0000-4000-8000-000000000000', lpad(n::text, 6, '0'))::uuid,
  format('7000%s-0000-4000-8000-000000000000', lpad((n % 200)::text, 4, '0')),
  format('MEDIDA-%s', n), 'Urbana', 'DISPONIBLE', now()
FROM generate_series(1, 100000) AS n;

INSERT INTO anclajes (id, numero, estado, bicicleta_id, estacion_id)
SELECT gen_random_uuid(), (n - 1) / 10000 + 1, 'OPERATIVO',
  format('71%s-0000-4000-8000-000000000000', lpad(n::text, 6, '0'))::uuid,
  format('72%s-0000-4000-8000-000000000000', lpad(((n - 1) % 10000 + 1)::text, 6, '0'))::uuid
FROM generate_series(1, 100000) AS n;

-- Tres pasos por bici
INSERT INTO historial_bicicletas (id, gestor_id, bicicleta_id, estacion_id, llegada_en)
SELECT gen_random_uuid(), bici.gestor_id, bici.id, '72000001-0000-4000-8000-000000000000',
  now() - paso * interval '1 day'
FROM bicicletas bici CROSS JOIN generate_series(1, 3) AS paso
WHERE bici.codigo_bicicleta LIKE 'MEDIDA-%';
ANALYZE estaciones, bicicletas, anclajes, historial_bicicletas;

\echo '== Estaciones de un gestor, con índice por gestor_id'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM estaciones WHERE gestor_id = :gestor;
\echo '== Bicis de un gestor, con índice por gestor_id'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM bicicletas WHERE gestor_id = :gestor;
\echo '== Histórico de una bici, con IDX_historial_bicicletas_gestor_bici'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM historial_bicicletas
WHERE gestor_id = :gestor AND bicicleta_id = :bici ORDER BY llegada_en;
\echo '== Bicis disponibles por estación de un gestor, con índices'
EXPLAIN (ANALYZE, BUFFERS)
SELECT estacion.id, count(bici.id)
FROM anclajes anclaje
JOIN estaciones estacion ON estacion.id = anclaje.estacion_id
LEFT JOIN bicicletas bici ON bici.id = anclaje.bicicleta_id
  AND bici.gestor_id = estacion.gestor_id AND bici.estado = 'DISPONIBLE'
WHERE estacion.gestor_id = :gestor AND anclaje.estado = 'OPERATIVO'
GROUP BY estacion.id;

DROP INDEX "IDX_4bd68418ef97d3dac66861138e", "IDX_ea73112243cc7c30322c9119bb",
  "IDX_historial_bicicletas_gestor_bici";

\echo '== Estaciones de un gestor, sin índice'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM estaciones WHERE gestor_id = :gestor;
\echo '== Bicis de un gestor, sin índice'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM bicicletas WHERE gestor_id = :gestor;
\echo '== Histórico de una bici, sin índice'
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM historial_bicicletas
WHERE gestor_id = :gestor AND bicicleta_id = :bici ORDER BY llegada_en;

ROLLBACK;
