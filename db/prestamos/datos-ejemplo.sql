-- Datos de ejemplo de prestamos, todos ficticios. Los carga el servicio
-- datos-prestamos de Docker Compose (perfil ejemplo) cuando el microservicio ya
-- ha aplicado sus migraciones y estaciones-bici tiene sus bicis de ejemplo.
--
-- Se puede ejecutar varias veces: los ids son fijos y ON CONFLICT DO NOTHING
-- no toca lo que ya existe, aunque después se haya devuelto la bici.
--
-- Las bicis y los límites de cada gestor no se escriben aquí: prestamos guarda
-- una copia y la rellena él con los eventos de estaciones-bici y de usuarios.

-- Alquileres terminados en los que se avisó de una avería: son los de
-- db/incidencias/averias-ejemplo.txt y acaban a la hora de cada aviso
INSERT INTO alquileres (id, bicicleta_id, usuario_id, gestor_id, fecha_inicio, fecha_fin) VALUES
  ('9b000001-0000-4000-8000-000000000001', 'b1c10003-0000-4000-8000-000000000000', 'd0000001-0000-4000-8000-000000000001', 'a0000001-0000-4000-8000-000000000001', '2026-12-15T08:55:00Z', '2026-12-15T09:20:00Z'),
  ('9b000002-0000-4000-8000-000000000002', 'b1c10007-0000-4000-8000-000000000000', 'd0000002-0000-4000-8000-000000000002', 'a0000001-0000-4000-8000-000000000001', '2026-12-17T17:10:00Z', '2026-12-17T17:45:00Z'),
  ('9b000003-0000-4000-8000-000000000003', 'b1c10011-0000-4000-8000-000000000000', 'd0000001-0000-4000-8000-000000000001', 'a0000001-0000-4000-8000-000000000001', '2026-12-20T10:50:00Z', '2026-12-20T11:05:00Z'),
  ('9b000004-0000-4000-8000-000000000004', 'b1c10014-0000-4000-8000-000000000000', 'd0000004-0000-4000-8000-000000000004', 'a0000002-0000-4000-8000-000000000002', '2026-12-19T08:05:00Z', '2026-12-19T08:30:00Z')
ON CONFLICT DO NOTHING;

-- Alquileres de los últimos días, para las consultas de uso. El último sigue
-- abierto: Pablo todavía no ha devuelto la bici 2.
INSERT INTO alquileres (id, bicicleta_id, usuario_id, gestor_id, fecha_inicio, fecha_fin)
SELECT
  datos.id::uuid, datos.bicicleta_id::uuid, datos.usuario_id::uuid, datos.gestor_id::uuid,
  date_trunc('milliseconds', now() - datos.hace::interval),
  date_trunc('milliseconds', now() - datos.hace::interval) + datos.duracion::interval
FROM (VALUES
  ('9b000005-0000-4000-8000-000000000005', 'b1c10001-0000-4000-8000-000000000000', 'd0000001-0000-4000-8000-000000000001', 'a0000001-0000-4000-8000-000000000001', '4 days', '35 minutes'),
  ('9b000006-0000-4000-8000-000000000006', 'b1c10006-0000-4000-8000-000000000000', 'd0000001-0000-4000-8000-000000000001', 'a0000001-0000-4000-8000-000000000001', '2 days', '50 minutes'),
  ('9b000007-0000-4000-8000-000000000007', 'b1c10001-0000-4000-8000-000000000000', 'd0000001-0000-4000-8000-000000000001', 'a0000001-0000-4000-8000-000000000001', '3 hours', '20 minutes'),
  ('9b000008-0000-4000-8000-000000000008', 'b1c10001-0000-4000-8000-000000000000', 'd0000003-0000-4000-8000-000000000003', 'a0000001-0000-4000-8000-000000000001', '3 days', '15 minutes'),
  ('9b000009-0000-4000-8000-000000000009', 'b1c10009-0000-4000-8000-000000000000', 'd0000003-0000-4000-8000-000000000003', 'a0000001-0000-4000-8000-000000000001', '1 day', '1 hour'),
  ('9b000010-0000-4000-8000-000000000010', 'b1c10013-0000-4000-8000-000000000000', 'd0000004-0000-4000-8000-000000000004', 'a0000002-0000-4000-8000-000000000002', '2 days', '45 minutes'),
  ('9b000011-0000-4000-8000-000000000011', 'b1c10002-0000-4000-8000-000000000000', 'd0000002-0000-4000-8000-000000000002', 'a0000001-0000-4000-8000-000000000001', '20 minutes', NULL)
) AS datos (id, bicicleta_id, usuario_id, gestor_id, hace, duracion)
ON CONFLICT DO NOTHING;

-- El evento del alquiler abierto va al Outbox, igual que al alquilar por la
-- API: el relay lo publica y estaciones-bici marca la bici como ALQUILADA y
-- libera su anclaje. Los terminados no se publican: sus bicis ya están de vuelta.
INSERT INTO outbox (id_evento, tipo, topic, clave, secuencia, payload)
SELECT
  evento.id, 'BicicletaAlquilada', 'prestamos.eventos', alquiler.bicicleta_id::text,
  (SELECT coalesce(max(secuencia), 0) + 1 FROM outbox WHERE clave = alquiler.bicicleta_id::text),
  jsonb_build_object(
    'idEvento', evento.id,
    'tipo', 'BicicletaAlquilada',
    'ocurridoEn', to_char(alquiler.fecha_inicio AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'version', 1,
    'datos', jsonb_build_object(
      'alquilerId', alquiler.id,
      'bicicletaId', alquiler.bicicleta_id,
      'usuarioId', alquiler.usuario_id,
      'gestorId', alquiler.gestor_id
    )
  )
FROM alquileres alquiler
CROSS JOIN (VALUES ('9e000011-0000-4000-8000-000000000011'::uuid)) AS evento (id)
WHERE alquiler.id = '9b000011-0000-4000-8000-000000000011'
ON CONFLICT DO NOTHING;
