/**
 * Nombres de los microservicios de CicloHub. Se usan para saber a qué servicio
 * reenvía la pasarela cada petición y, más adelante, como consumer group de
 * Kafka de cada servicio (uno por servicio).
 */
export const SERVICIOS = {
  USUARIOS: 'usuarios',
  ESTACIONES_BICI: 'estaciones-bici',
  PRESTAMOS: 'prestamos',
  INCIDENCIAS: 'incidencias',
} as const;

export type NombreServicio = (typeof SERVICIOS)[keyof typeof SERVICIOS];

/** Puerto HTTP de la pasarela, la única puerta de entrada desde fuera. */
export const PUERTO_GATEWAY = 3000;

/**
 * Puerto HTTP por defecto de cada microservicio. En local cada uno usa el suyo
 * para poder arrancarlos a la vez; en Docker se puede cambiar con `PORT`.
 */
export const PUERTOS_SERVICIOS: Record<NombreServicio, number> = {
  usuarios: 3001,
  'estaciones-bici': 3002,
  prestamos: 3003,
  incidencias: 3004,
};

/**
 * Variable de entorno con la URL base de un servicio, por ejemplo
 * `ESTACIONES_BICI_URL` para `estaciones-bici`.
 */
export function variableUrlServicio(servicio: NombreServicio): string {
  return `${servicio.replace(/-/g, '_').toUpperCase()}_URL`;
}

/**
 * URL base de un microservicio, sin barra final. Se toma de su variable de
 * entorno (en Docker, `http://<servicio>:3000`) y, si no está, de localhost
 * con el puerto por defecto del servicio.
 */
export function urlServicio(
  servicio: NombreServicio,
  entorno: NodeJS.ProcessEnv = process.env,
): string {
  const url =
    entorno[variableUrlServicio(servicio)] ??
    `http://localhost:${PUERTOS_SERVICIOS[servicio]}`;
  return url.replace(/\/+$/, '');
}

/**
 * Puerto en el que escucha un servicio: `PORT` si está definido y, si no, el
 * puerto por defecto del servicio.
 */
export function puertoServicio(
  servicio: NombreServicio,
  entorno: NodeJS.ProcessEnv = process.env,
): number {
  const puerto = Number(entorno.PORT);
  return Number.isInteger(puerto) && puerto > 0
    ? puerto
    : PUERTOS_SERVICIOS[servicio];
}
