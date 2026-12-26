-- Consultas de ejemplo de estaciones-bici sobre los datos de datos-ejemplo.sql.
--   docker compose exec -T postgres psql -U estaciones_bici -d estaciones_bici < db/estaciones-bici/consultas.sql
--
-- Toda consulta sobre datos de un gestor filtra por gestor_id. En la aplicación
-- ese valor sale siempre del token.
\set gestor '''a0000001-0000-4000-8000-000000000001'''

-- 1. Estaciones de un gestor con sus bicis disponibles y sus anclajes libres.
--    Usa el índice de estaciones por gestor_id y el único de anclajes
--    (estacion_id, numero) para leer solo los de esas estaciones.
SELECT
  estacion.nombre,
  estacion.capacidad,
  count(bici.id) FILTER (WHERE bici.estado = 'DISPONIBLE') AS bicis_disponibles,
  count(*) FILTER (WHERE anclaje.estado = 'OPERATIVO' AND anclaje.bicicleta_id IS NULL) AS anclajes_libres,
  count(*) FILTER (WHERE anclaje.estado = 'AVERIADO') AS anclajes_averiados
FROM estaciones estacion
JOIN anclajes anclaje ON anclaje.estacion_id = estacion.id
LEFT JOIN bicicletas bici ON bici.id = anclaje.bicicleta_id
WHERE estacion.gestor_id = :gestor AND estacion.estado = 'ACTIVA'
GROUP BY estacion.id
ORDER BY estacion.nombre;

-- 2. Bicis de un gestor por estado. Usa el índice de bicicletas por gestor_id.
SELECT estado, count(*) AS bicis
FROM bicicletas
WHERE gestor_id = :gestor
GROUP BY estado
ORDER BY estado;

-- 3. Histórico de una bici, en orden. IDX_historial_bicicletas_gestor_bici
--    (gestor_id, bicicleta_id, llegada_en) sirve para filtrar y para ordenar.
SELECT estacion.nombre, paso.llegada_en::date AS llegada
FROM historial_bicicletas paso
JOIN estaciones estacion ON estacion.id = paso.estacion_id
WHERE paso.gestor_id = :gestor
  AND paso.bicicleta_id = 'b1c10001-0000-4000-8000-000000000000'
ORDER BY paso.llegada_en;

-- 4. En qué anclaje está una bici. La restricción única de bicicleta_id impide
--    que esté en dos y hace la búsqueda directa.
SELECT estacion.nombre, anclaje.numero
FROM anclajes anclaje
JOIN estaciones estacion ON estacion.id = anclaje.estacion_id
WHERE anclaje.bicicleta_id = 'b1c10001-0000-4000-8000-000000000000'
  AND estacion.gestor_id = :gestor;

-- 5. Bicis en camino entre dos estaciones: no tienen anclaje.
SELECT bici.codigo_bicicleta, bici.modelo
FROM bicicletas bici
LEFT JOIN anclajes anclaje ON anclaje.bicicleta_id = bici.id
WHERE bici.gestor_id = :gestor AND bici.estado = 'EN_TRANSITO' AND anclaje.id IS NULL;

-- 6. Uso de cada plan: estaciones y bicis en servicio de cada gestor, para
--    compararlo con los máximos del Básico (10 y 100). Es de administración: es
--    la única que mira a todos los gestores.
SELECT
  estaciones.gestor_id,
  estaciones.total AS estaciones,
  coalesce(bicis.total, 0) AS bicis
FROM (
  SELECT gestor_id, count(*) AS total FROM estaciones WHERE estado <> 'BAJA' GROUP BY gestor_id
) AS estaciones
LEFT JOIN (
  SELECT gestor_id, count(*) AS total FROM bicicletas WHERE estado <> 'BAJA' GROUP BY gestor_id
) AS bicis USING (gestor_id)
ORDER BY estaciones.gestor_id;
