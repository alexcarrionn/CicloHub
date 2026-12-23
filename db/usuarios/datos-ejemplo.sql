-- Datos de ejemplo de usuarios, todos ficticios. Los carga el servicio
-- datos-usuarios de Docker Compose (perfil ejemplo) cuando el microservicio ya
-- ha aplicado sus migraciones.
--
-- Se puede ejecutar varias veces: los ids son fijos y ON CONFLICT DO NOTHING
-- no toca lo que ya existe. Los ids de los gestores y de los usuarios son los
-- mismos que usan los datos de ejemplo de estaciones-bici e incidencias.
--
-- La contraseña de las cuentas llega en :contrasena desde el entorno, para que
-- no esté en el repo. pgcrypto la guarda como el servicio: bcrypt con coste 10.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Un gestor de cada plan
INSERT INTO gestores (id, organizacion, plan, creado_en) VALUES
  ('a0000001-0000-4000-8000-000000000001', 'Ayuntamiento de Valdebicis', 'PREMIUM', now() - interval '60 days'),
  ('a0000002-0000-4000-8000-000000000002', 'Consorcio Costa Pedal', 'BASICO', now() - interval '30 days')
ON CONFLICT DO NOTHING;

-- Las dos solicitudes ya autorizadas, una pendiente y una rechazada
INSERT INTO solicitudes_alta
  (id, nombre, apellidos, organizacion, telefono, email, hash_contrasena, plan, estado, creada_en)
SELECT
  datos.id::uuid, datos.nombre, datos.apellidos, datos.organizacion, datos.telefono,
  datos.email, crypt(:'contrasena', gen_salt('bf', 10)), datos.plan, datos.estado,
  now() - datos.antiguedad::interval
FROM (VALUES
  ('50000001-0000-4000-8000-000000000001', 'Elena', 'Prado Ruiz', 'Ayuntamiento de Valdebicis', '+34600000001', 'gestor.premium@example.com', 'PREMIUM', 'AUTORIZADA', '61 days'),
  ('50000002-0000-4000-8000-000000000002', 'Marcos', 'Vega Soler', 'Consorcio Costa Pedal', '+34600000002', 'gestor.basico@example.com', 'BASICO', 'AUTORIZADA', '31 days'),
  ('50000003-0000-4000-8000-000000000003', 'Irene', 'Campos Gil', 'Mancomunidad Vía Verde', '+34600000003', 'gestor.pendiente@example.com', 'BASICO', 'PENDIENTE', '2 days'),
  ('50000004-0000-4000-8000-000000000004', 'Tomás', 'Rey Marín', 'Asociación Sin Datos', '+34600000004', 'gestor.rechazado@example.com', 'PREMIUM', 'RECHAZADA', '10 days')
) AS datos (id, nombre, apellidos, organizacion, telefono, email, plan, estado, antiguedad)
ON CONFLICT DO NOTHING;

-- Las cuentas de los dos gestores. Sin datos personales, como al autorizarlos
INSERT INTO usuarios (id, email, hash_contrasena, rol, estado, gestor_id, creado_en)
SELECT
  datos.id::uuid, datos.email, crypt(:'contrasena', gen_salt('bf', 10)), 'GESTOR', 'ACTIVO',
  datos.gestor_id::uuid, now() - datos.antiguedad::interval
FROM (VALUES
  ('c0000001-0000-4000-8000-000000000001', 'gestor.premium@example.com', 'a0000001-0000-4000-8000-000000000001', '60 days'),
  ('c0000002-0000-4000-8000-000000000002', 'gestor.basico@example.com', 'a0000002-0000-4000-8000-000000000002', '30 days')
) AS datos (id, email, gestor_id, antiguedad)
ON CONFLICT DO NOTHING;

-- Usuarios que ya han activado su cuenta: tres de un gestor y uno del otro
INSERT INTO usuarios
  (id, email, hash_contrasena, rol, estado, gestor_id, nombre, apellidos, telefono,
   fecha_nacimiento, privacidad_aceptada_en, creado_en)
SELECT
  datos.id::uuid, datos.email, crypt(:'contrasena', gen_salt('bf', 10)), 'USUARIO', 'ACTIVO',
  datos.gestor_id::uuid, datos.nombre, datos.apellidos, datos.telefono,
  datos.fecha_nacimiento::date, now() - datos.antiguedad::interval, now() - datos.antiguedad::interval
FROM (VALUES
  ('d0000001-0000-4000-8000-000000000001', 'lucia@example.com', 'a0000001-0000-4000-8000-000000000001', 'Lucía', 'Nieto Sanz', '+34600000011', '1998-04-12', '20 days'),
  ('d0000002-0000-4000-8000-000000000002', 'pablo@example.com', 'a0000001-0000-4000-8000-000000000001', 'Pablo', 'O''Connor Díaz', '+34600000012', '1985-11-30', '15 days'),
  ('d0000003-0000-4000-8000-000000000003', 'sara@example.com', 'a0000001-0000-4000-8000-000000000001', 'Sara', 'Molina Peña', '+34600000013', '2004-02-29', '5 days'),
  ('d0000004-0000-4000-8000-000000000004', 'diego@example.com', 'a0000002-0000-4000-8000-000000000002', 'Diego', 'Ibáñez Cano', '+34600000014', '1972-07-01', '12 days')
) AS datos (id, email, gestor_id, nombre, apellidos, telefono, fecha_nacimiento, antiguedad)
ON CONFLICT DO NOTHING;

-- Códigos de activación: los usados por esas cuentas, dos vigentes y uno
-- caducado. Valen 7 días desde que se emiten.
INSERT INTO codigos_activacion (id, codigo, gestor_id, emitido_en, caduca_en, usado_en)
SELECT
  datos.id::uuid, datos.codigo, datos.gestor_id::uuid, now() - datos.emitido::interval,
  now() - datos.emitido::interval + interval '7 days', now() - datos.usado::interval
FROM (VALUES
  ('e0000001-0000-4000-8000-000000000001', 'EJEMPAAA', 'a0000001-0000-4000-8000-000000000001', '21 days', '20 days'),
  ('e0000002-0000-4000-8000-000000000002', 'EJEMPAAB', 'a0000001-0000-4000-8000-000000000001', '16 days', '15 days'),
  ('e0000003-0000-4000-8000-000000000003', 'EJEMPAAC', 'a0000001-0000-4000-8000-000000000001', '6 days', '5 days'),
  ('e0000004-0000-4000-8000-000000000004', 'EJEMPAAD', 'a0000002-0000-4000-8000-000000000002', '13 days', '12 days'),
  ('e0000005-0000-4000-8000-000000000005', 'EJEMPVGA', 'a0000001-0000-4000-8000-000000000001', '0 days', NULL),
  ('e0000006-0000-4000-8000-000000000006', 'EJEMPVGB', 'a0000002-0000-4000-8000-000000000002', '0 days', NULL),
  ('e0000007-0000-4000-8000-000000000007', 'EJEMPCAD', 'a0000001-0000-4000-8000-000000000001', '30 days', NULL)
) AS datos (id, codigo, gestor_id, emitido, usado)
ON CONFLICT DO NOTHING;

-- El evento de cada gestor autorizado va al Outbox, igual que al autorizarlo
-- por la API: el relay lo publica y los demás servicios reciben su plan.
INSERT INTO outbox (id_evento, tipo, topic, clave, secuencia, payload)
SELECT
  evento.id_evento, 'GestorAutorizado', 'usuarios.eventos', gestores.id::text, 1,
  jsonb_build_object(
    'idEvento', evento.id_evento,
    'tipo', 'GestorAutorizado',
    'ocurridoEn', to_char(gestores.creado_en AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'version', 1,
    'datos', jsonb_build_object('gestorId', gestores.id, 'plan', gestores.plan)
  )
FROM gestores
JOIN (VALUES
  ('f0000001-0000-4000-8000-000000000001'::uuid, 'a0000001-0000-4000-8000-000000000001'::uuid),
  ('f0000002-0000-4000-8000-000000000002'::uuid, 'a0000002-0000-4000-8000-000000000002'::uuid)
) AS evento (id_evento, gestor_id) ON evento.gestor_id = gestores.id
ON CONFLICT DO NOTHING;
