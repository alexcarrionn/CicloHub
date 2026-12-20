import { MensajeOutboxEntity } from '@app/persistencia';
import type { DomainEvent } from '@app/shared';
import { Repository } from 'typeorm';
import { RegistroOutboxTransaccional } from '../aplicacion/registro-outbox-transaccional';
import { MapeadorEventosOutbox } from './mapeador-eventos-outbox';

/** Guarda mensajes Outbox usando el repositorio de la transacción activa. */
export class RepositorioOutboxTypeorm extends RegistroOutboxTransaccional {
  constructor(private readonly tabla: Repository<MensajeOutboxEntity>) {
    super();
  }

  async guardarEventos(eventos: DomainEvent[]): Promise<void> {
    if (eventos.length === 0) {
      return;
    }

    const mensajes = eventos.map((evento) =>
      MapeadorEventosOutbox.aPersistencia(evento),
    );
    const secuenciasIniciales = await this.buscarUltimasSecuencias([
      ...new Set(mensajes.map((mensaje) => mensaje.clave)),
    ]);
    const siguientesSecuencias = new Map(secuenciasIniciales);
    const mensajesOrdenados = mensajes.map((mensaje) => {
      const secuencia = (siguientesSecuencias.get(mensaje.clave) ?? 0n) + 1n;
      siguientesSecuencias.set(mensaje.clave, secuencia);
      return { ...mensaje, secuencia: secuencia.toString() };
    });

    await this.tabla.save(mensajesOrdenados);
  }

  private async buscarUltimasSecuencias(
    claves: string[],
  ): Promise<Map<string, bigint>> {
    // Recoger/entregar mantienen bloqueada la fila de la bici hasta el commit;
    // el alta usa un UUID recién creado. Así, MAX + 1 se asigna en serie por bici.
    const secuencias = await Promise.all(
      claves.map(async (clave) => {
        const [fila] = await this.tabla.manager.query<
          { ultimaSecuencia: string }[]
        >(
          'SELECT COALESCE(MAX("secuencia"), 0)::text AS "ultimaSecuencia" FROM "outbox" WHERE "clave" = $1',
          [clave],
        );
        return [clave, BigInt(fila.ultimaSecuencia)] as const;
      }),
    );
    return new Map(secuencias);
  }
}
