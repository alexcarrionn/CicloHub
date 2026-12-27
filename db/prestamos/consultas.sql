-- Consultas de ejemplo de prestamos sobre los datos de datos-ejemplo.sql.
--   docker compose exec -T postgres psql -U prestamos -d prestamos < db/prestamos/consultas.sql
--
-- Toda consulta sobre datos de un gestor filtra por gestor_id. En la aplicación
-- ese valor sale siempre del token.
\set gestor '''a0000001-0000-4000-8000-000000000001'''
\set usuario '''d0000001-0000-4000-8000-000000000001'''

-- 1. Minutos que lleva usados un usuario hoy y esta semana, en hora de Madrid.
--    Es lo que se compara con los límites al alquilar: solo cuentan los
--    terminados, en el día en que empezaron. IDX_alquileres_gestor_usuario_inicio
--    filtra por las tres columnas, así que lee solo los de esta semana.
SELECT
  round(coalesce(sum(extract(epoch FROM fecha_fin - fecha_inicio)) FILTER (
    WHERE fecha_inicio >= date_trunc('day', now(), 'Europe/Madrid')), 0) / 60) AS minutos_hoy,
  round(coalesce(sum(extract(epoch FROM fecha_fin - fecha_inicio)), 0) / 60) AS minutos_semana
FROM alquileres
WHERE gestor_id = :gestor AND usuario_id = :usuario
  AND fecha_inicio >= date_trunc('week', now(), 'Europe/Madrid')
  AND fecha_fin IS NOT NULL;

-- 2. Histórico de alquileres de un usuario, del más nuevo al más antiguo. El
--    mismo índice sirve para filtrar y para ordenar.
SELECT bicicleta_id, fecha_inicio, fecha_fin, fecha_fin - fecha_inicio AS duracion
FROM alquileres
WHERE gestor_id = :gestor AND usuario_id = :usuario
ORDER BY fecha_inicio DESC;

-- 3. Quién tiene ahora una bici. Usa UQ_alquileres_bicicleta_activa, un índice
--    parcial: solo contiene los alquileres abiertos y, al ser único, impide que
--    una bici tenga dos.
SELECT usuario_id, fecha_inicio
FROM alquileres
WHERE bicicleta_id = 'b1c10002-0000-4000-8000-000000000000'
  AND gestor_id = :gestor AND fecha_fin IS NULL;

-- 4. Alquileres abiertos de un gestor, del que más tiempo lleva al que menos.
SELECT bicicleta_id, usuario_id, date_trunc('minute', now() - fecha_inicio) AS lleva
FROM alquileres
WHERE gestor_id = :gestor AND fecha_fin IS NULL
ORDER BY fecha_inicio;

-- 5. Bicis más usadas de un gestor en los últimos 30 días.
SELECT
  bicicleta_id,
  count(*) AS alquileres,
  round(sum(extract(epoch FROM fecha_fin - fecha_inicio)) / 60) AS minutos
FROM alquileres
WHERE gestor_id = :gestor AND fecha_inicio >= now() - interval '30 days' AND fecha_fin IS NOT NULL
GROUP BY bicicleta_id
ORDER BY alquileres DESC, minutos DESC;

-- 6. Bicis de un gestor por estado, según la copia que prestamos mantiene con
--    los eventos de estaciones-bici. Usa IDX_bicicletas_alquilables_gestor_id.
SELECT estado, count(*) AS bicis
FROM bicicletas_alquilables
WHERE gestor_id = :gestor
GROUP BY estado
ORDER BY estado;
