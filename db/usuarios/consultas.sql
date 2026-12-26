-- Consultas de ejemplo de usuarios sobre los datos de datos-ejemplo.sql.
--   docker compose exec -T postgres psql -U usuarios -d usuarios < db/usuarios/consultas.sql
--
-- Toda consulta sobre datos de un gestor filtra por gestor_id. En la aplicación
-- ese valor sale siempre del token.
\set gestor '''a0000001-0000-4000-8000-000000000001'''

-- 1. Usuarios de un gestor, por apellidos. Usa idx_usuarios_gestor.
SELECT id, nombre, apellidos, estado, creado_en::date AS alta
FROM usuarios
WHERE gestor_id = :gestor AND rol = 'USUARIO'
ORDER BY apellidos, nombre;

-- 2. Inicio de sesión: la cuenta de un email. Usa uq_usuarios_email, que
--    además impide que haya dos cuentas con el mismo.
SELECT id, rol, estado, gestor_id
FROM usuarios
WHERE email = 'lucia@example.com';

-- 3. Códigos de un gestor con su estado, que no se guarda: se calcula con las
--    fechas. Usa IDX_codigos_activacion_gestor.
SELECT
  codigo,
  CASE
    WHEN usado_en IS NOT NULL THEN 'USADO'
    WHEN caduca_en <= now() THEN 'CADUCADO'
    ELSE 'EMITIDO'
  END AS estado,
  caduca_en::date AS caduca
FROM codigos_activacion
WHERE gestor_id = :gestor
ORDER BY emitido_en DESC;

-- 4. Solicitudes que el admin tiene que revisar, de la más antigua a la más
--    nueva. Usa uq_solicitudes_alta_email_pendiente, un índice parcial: solo
--    contiene las pendientes, así que no crece con las ya revisadas.
SELECT id, organizacion, plan, creada_en::date AS solicitada
FROM solicitudes_alta
WHERE estado = 'PENDIENTE'
ORDER BY creada_en, id;

-- 5. Gestores con su plan y cuántos usuarios activos tiene cada uno. Es de
--    administración: es la única que mira a todos los gestores.
SELECT gestores.organizacion, gestores.plan, count(usuarios.id) AS usuarios_activos
FROM gestores
LEFT JOIN usuarios
  ON usuarios.gestor_id = gestores.id AND usuarios.rol = 'USUARIO' AND usuarios.estado = 'ACTIVO'
GROUP BY gestores.id
ORDER BY usuarios_activos DESC;

-- 6. Eventos del Outbox que el relay todavía no ha publicado en Kafka. Usa
--    IDX_outbox_pendientes_orden, también parcial.
SELECT tipo, clave, secuencia, intentos
FROM outbox
WHERE publicado_en IS NULL
ORDER BY clave, secuencia
LIMIT 100;
