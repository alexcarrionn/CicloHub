-- Datos de ejemplo de estaciones-bici, todos ficticios. Los carga el servicio
-- datos-estaciones-bici de Docker Compose (perfil ejemplo) cuando el
-- microservicio ya ha aplicado sus migraciones.
--
-- Se puede ejecutar varias veces: los ids son fijos y ON CONFLICT DO NOTHING
-- no toca lo que ya existe, aunque después se haya movido alguna bici.
-- Los gestores son los de los datos de ejemplo de usuarios.

-- Cuatro estaciones del gestor Premium (una dada de baja) y dos del Básico
INSERT INTO estaciones
  (id, gestor_id, nombre, codigo_postal, latitud, longitud, capacidad, estado) VALUES
  ('e5700001-0000-4000-8000-000000000001', 'a0000001-0000-4000-8000-000000000001', 'Plaza del Ejemplo, 1', '30001', 37.9838, -1.1280, 12, 'ACTIVA'),
  ('e5700002-0000-4000-8000-000000000002', 'a0000001-0000-4000-8000-000000000001', 'Avenida del Carril Bici, 20', '30007', 37.9925, -1.1200, 10, 'ACTIVA'),
  ('e5700003-0000-4000-8000-000000000003', 'a0000001-0000-4000-8000-000000000001', 'Campus Universitario, s/n', '30100', 38.0190, -1.1700, 8, 'ACTIVA'),
  ('e5700004-0000-4000-8000-000000000004', 'a0000001-0000-4000-8000-000000000001', 'Calle Cerrada, 3', '30002', 37.9790, -1.1230, 6, 'BAJA'),
  ('e5700005-0000-4000-8000-000000000005', 'a0000002-0000-4000-8000-000000000002', 'Paseo del Puerto, 5', '30201', 37.5990, -0.9860, 10, 'ACTIVA'),
  ('e5700006-0000-4000-8000-000000000006', 'a0000002-0000-4000-8000-000000000002', 'Calle del Faro, 12', '30202', 37.6070, -0.9750, 10, 'ACTIVA')
ON CONFLICT DO NOTHING;

-- Bicis: qué estación, qué anclaje ocupa y cuántos días lleva dada de alta.
-- La 12 no tiene anclaje porque la lleva un transportista.
CREATE TEMPORARY TABLE bicis_ejemplo ON COMMIT DROP AS
SELECT
  -- El número va al principio: el código de la bici sale de las 12 primeras
  -- cifras del id y tiene que ser único
  format('b1c1%s-0000-4000-8000-000000000000', lpad(numero::text, 4, '0'))::uuid AS id,
  numero,
  estacion_id::uuid,
  anclaje,
  modelo,
  date_trunc('milliseconds', now() - dias * interval '1 day') AS fecha_alta
FROM (VALUES
  (1, 'e5700001-0000-4000-8000-000000000001', 1, 'Urbana 3V', 50),
  (2, 'e5700001-0000-4000-8000-000000000001', 2, 'Urbana 3V', 50),
  (3, 'e5700001-0000-4000-8000-000000000001', 3, 'Urbana 7V', 45),
  (4, 'e5700001-0000-4000-8000-000000000001', 4, 'Eléctrica', 40),
  (5, 'e5700001-0000-4000-8000-000000000001', 5, 'Eléctrica', 40),
  (6, 'e5700002-0000-4000-8000-000000000002', 1, 'Urbana 3V', 38),
  (7, 'e5700002-0000-4000-8000-000000000002', 2, 'Urbana 7V', 38),
  (8, 'e5700002-0000-4000-8000-000000000002', 3, 'Eléctrica', 35),
  (9, 'e5700003-0000-4000-8000-000000000003', 1, 'Urbana 3V', 30),
  (10, 'e5700003-0000-4000-8000-000000000003', 2, 'Urbana 7V', 30),
  (11, 'e5700003-0000-4000-8000-000000000003', 3, 'Eléctrica', 25),
  (12, 'e5700003-0000-4000-8000-000000000003', NULL, 'Urbana 3V', 25),
  (13, 'e5700005-0000-4000-8000-000000000005', 1, 'Paseo', 20),
  (14, 'e5700005-0000-4000-8000-000000000005', 2, 'Paseo', 20),
  (15, 'e5700006-0000-4000-8000-000000000006', 1, 'Paseo', 18),
  (16, 'e5700006-0000-4000-8000-000000000006', 2, 'Eléctrica', 18)
) AS datos (numero, estacion_id, anclaje, modelo, dias);

INSERT INTO bicicletas (id, gestor_id, codigo_bicicleta, modelo, estado, fecha_alta)
SELECT
  bici.id, estacion.gestor_id,
  'BICI-' || upper(left(replace(bici.id::text, '-', ''), 12)),
  bici.modelo,
  CASE WHEN bici.anclaje IS NULL THEN 'EN_TRANSITO' ELSE 'DISPONIBLE' END,
  bici.fecha_alta
FROM bicis_ejemplo bici
JOIN estaciones estacion ON estacion.id = bici.estacion_id
ON CONFLICT DO NOTHING;

-- Tantos anclajes como la capacidad de cada estación. El último de la estación
-- 1 está averiado.
INSERT INTO anclajes (id, numero, estado, bicicleta_id, estacion_id)
SELECT
  format('ac%s%s-0000-4000-8000-000000000000',
    right(left(estacion.id::text, 8), 2), lpad(plaza::text, 4, '0'))::uuid,
  plaza,
  CASE WHEN estacion.id = 'e5700001-0000-4000-8000-000000000001' AND plaza = 12
    THEN 'AVERIADO' ELSE 'OPERATIVO' END,
  bici.id,
  estacion.id
FROM estaciones estacion
CROSS JOIN LATERAL generate_series(1, estacion.capacidad) AS plaza
LEFT JOIN bicis_ejemplo bici ON bici.estacion_id = estacion.id AND bici.anclaje = plaza
WHERE estacion.id::text LIKE 'e57000__-0000-4000-8000-%'
ON CONFLICT DO NOTHING;

-- Histórico: la estación en la que se dio de alta cada bici. La 1 y la 6 han
-- pasado antes por otra, así que tienen dos pasos.
INSERT INTO historial_bicicletas (id, gestor_id, bicicleta_id, estacion_id, llegada_en)
SELECT
  format('415%s1-0000-4000-8000-000000000000', lpad(bici.numero::text, 4, '0'))::uuid,
  estacion.gestor_id, bici.id,
  CASE bici.numero
    WHEN 1 THEN 'e5700002-0000-4000-8000-000000000002'::uuid
    WHEN 6 THEN 'e5700003-0000-4000-8000-000000000003'::uuid
    ELSE bici.estacion_id
  END,
  bici.fecha_alta
FROM bicis_ejemplo bici
JOIN estaciones estacion ON estacion.id = bici.estacion_id
UNION ALL
SELECT
  format('415%s2-0000-4000-8000-000000000000', lpad(bici.numero::text, 4, '0'))::uuid,
  estacion.gestor_id, bici.id, bici.estacion_id, bici.fecha_alta + interval '10 days'
FROM bicis_ejemplo bici
JOIN estaciones estacion ON estacion.id = bici.estacion_id
WHERE bici.numero IN (1, 6)
ON CONFLICT DO NOTHING;

-- Los eventos van al Outbox, igual que al dar de alta o recoger la bici por la
-- API: el relay los publica y prestamos se entera de qué bicis hay.
INSERT INTO outbox (id_evento, tipo, topic, clave, secuencia, payload)
SELECT
  evento.id_evento, evento.tipo, 'estaciones-bici.eventos', bici.id::text, evento.secuencia,
  jsonb_build_object(
    'idEvento', evento.id_evento,
    'tipo', evento.tipo,
    'ocurridoEn', to_char(evento.ocurrido_en AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'version', 1,
    'datos', jsonb_build_object('bicicletaId', bici.id, 'gestorId', estacion.gestor_id) || evento.datos
  )
FROM bicis_ejemplo bici
JOIN estaciones estacion ON estacion.id = bici.estacion_id
CROSS JOIN LATERAL (
  SELECT
    format('0b0%s1-0000-4000-8000-000000000000', lpad(bici.numero::text, 4, '0'))::uuid,
    'BicicletaDadaDeAlta', 1, bici.fecha_alta, '{}'::jsonb
  UNION ALL
  SELECT
    format('0b0%s2-0000-4000-8000-000000000000', lpad(bici.numero::text, 4, '0'))::uuid,
    'EstadoBicicletaCambiado', 2, now(),
    '{"estadoAnterior": "DISPONIBLE", "estadoNuevo": "EN_TRANSITO"}'::jsonb
  WHERE bici.anclaje IS NULL
) AS evento (id_evento, tipo, secuencia, ocurrido_en, datos)
ON CONFLICT DO NOTHING;
