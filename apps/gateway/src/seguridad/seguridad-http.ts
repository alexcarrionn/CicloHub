import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';

/**
 * Variable de entorno con los orígenes, separados por comas, desde los que un
 * navegador puede llamar a la API (por ejemplo, `https://ciclohub.es`). Vacía,
 * ningún navegador puede hacerlo desde otra web. Este cuatrimestre no hay front
 * de CicloHub, y la app de transportistas llama a la API desde su servidor, no
 * desde el navegador, así que no necesita CORS.
 */
export const VARIABLE_ORIGENES_CORS = 'CORS_ORIGENES';

/** Lo que un front puede enviar: el token y el cuerpo en JSON. */
const CABECERAS_PERMITIDAS = ['Authorization', 'Content-Type'];

/** Los métodos que usa la API. */
const METODOS_PERMITIDOS = ['GET', 'POST', 'PATCH', 'DELETE'];

/**
 * Las cabeceras de respuesta que un front puede leer: el Location de las altas
 * y el X-Cache del listado de estaciones (E3-203).
 */
const CABECERAS_EXPUESTAS = ['Location', 'X-Cache'];

/** Segundos que el navegador guarda la respuesta a la consulta previa (preflight). */
const SEGUNDOS_CACHE_PREFLIGHT = 600;

/**
 * Lee la lista de orígenes permitidos. Falla al arrancar si alguno no es un
 * origen válido (`*`, una ruta, otro protocolo…): un CORS abierto por error
 * dejaría que cualquier web usara la API con el token del usuario.
 */
export function origenesPermitidos(valor: string | undefined): string[] {
  const origenes = (valor ?? '')
    .split(',')
    .map((origen) => origen.trim())
    .filter((origen) => origen.length > 0);

  origenes.forEach((origen) => {
    const url = URL.canParse(origen) ? new URL(origen) : null;
    const esOrigen =
      url !== null &&
      ['http:', 'https:'].includes(url.protocol) &&
      url.origin === origen;
    if (!esOrigen) {
      throw new Error(
        `${VARIABLE_ORIGENES_CORS} tiene un origen no válido: «${origen}». Usa protocolo, dominio y puerto, como https://ciclohub.es`,
      );
    }
  });
  return origenes;
}

/**
 * Cabeceras de seguridad (helmet) y CORS restringido en la pasarela, que es la
 * única entrada a la API (OWASP A05, ver `.claude/rules/seguridad-rgpd.md`).
 * Se llama antes de arrancar, como `configurarOpenApi`, para que vaya por
 * delante de los middlewares de los módulos: así una consulta previa de CORS se
 * responde aquí, sin pedir token ni llegar a los microservicios.
 */
export function configurarSeguridadHttp(
  app: INestApplication,
  origenes: string[] = origenesPermitidos(process.env[VARIABLE_ORIGENES_CORS]),
): void {
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // El despliegue en AWS (E3-205) sirve la pasarela por HTTP. Con esta
          // directiva, el navegador pediría por HTTPS los ficheros de Swagger UI
          // y la documentación en /api saldría en blanco. Se quitará cuando
          // haya TLS.
          upgradeInsecureRequests: null,
        },
      },
    }),
  );
  app.enableCors({
    origin: origenes,
    methods: METODOS_PERMITIDOS,
    allowedHeaders: CABECERAS_PERMITIDAS,
    exposedHeaders: CABECERAS_EXPUESTAS,
    maxAge: SEGUNDOS_CACHE_PREFLIGHT,
  });
}
