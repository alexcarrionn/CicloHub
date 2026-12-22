import { EventoIntegracion, TOPIC_DE_EVENTO } from '@app/contratos';
import type { Repository } from 'typeorm';
import { MensajeOutboxEntity } from '../mensaje-outbox.entity';

/**
 * Fila del Outbox para un evento de integración, pendiente de publicar. La
 * clave es el id del agregado: la del mensaje en Kafka y la que ordena.
 */
export function crearMensajeOutbox(
  sobre: EventoIntegracion<unknown>,
  clave: string,
  secuencia = '1',
): MensajeOutboxEntity {
  const mensaje = new MensajeOutboxEntity();
  mensaje.idEvento = sobre.idEvento;
  mensaje.tipo = sobre.tipo;
  mensaje.topic = TOPIC_DE_EVENTO[sobre.tipo];
  mensaje.clave = clave;
  mensaje.secuencia = secuencia;
  mensaje.payload = sobre;
  mensaje.publicadoEn = null;
  mensaje.intentos = 0;
  mensaje.ultimoError = null;
  return mensaje;
}

async function ultimasSecuencias(
  tabla: Repository<MensajeOutboxEntity>,
  claves: string[],
): Promise<Map<string, bigint>> {
  const secuencias = await Promise.all(
    claves.map(async (clave) => {
      const [fila] = await tabla.manager.query<{ ultimaSecuencia: string }[]>(
        'SELECT COALESCE(MAX("secuencia"), 0)::text AS "ultimaSecuencia" FROM "outbox" WHERE "clave" = $1',
        [clave],
      );
      return [clave, BigInt(fila.ultimaSecuencia)] as const;
    }),
  );
  return new Map(secuencias);
}

/**
 * Guarda los mensajes con la tabla de la transacción activa, numerando cada
 * uno con la siguiente secuencia de su clave (MAX + 1). Quien llama tiene que
 * tener bloqueado el agregado de cada clave hasta el commit, o usar un id
 * recién creado, para que dos transacciones no tomen la misma secuencia.
 */
export async function guardarEnOutbox(
  tabla: Repository<MensajeOutboxEntity>,
  mensajes: MensajeOutboxEntity[],
): Promise<void> {
  if (mensajes.length === 0) {
    return;
  }
  const siguientes = await ultimasSecuencias(tabla, [
    ...new Set(mensajes.map((mensaje) => mensaje.clave)),
  ]);
  const numerados = mensajes.map((mensaje) => {
    const secuencia = (siguientes.get(mensaje.clave) ?? 0n) + 1n;
    siguientes.set(mensaje.clave, secuencia);
    return { ...mensaje, secuencia: secuencia.toString() };
  });
  await tabla.save(numerados);
}
