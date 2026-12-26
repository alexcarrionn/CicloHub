import { Repository } from 'typeorm';
import {
  EventoProcesable,
  RegistroEventosProcesados,
} from '../aplicacion/registro-eventos-procesados';
import { EventoProcesadoEntity } from './evento-procesado.entity';

/** Registro PostgreSQL; el marcador comparte el manager de la transacción. */
export class RepositorioEventosProcesadosTypeorm extends RegistroEventosProcesados {
  constructor(private readonly tabla: Repository<EventoProcesadoEntity>) {
    super();
  }

  async yaProcesado(idEvento: string): Promise<boolean> {
    const fila = await this.tabla.findOneBy({ idEvento });
    return fila !== null;
  }

  async registrar({ idEvento, tipo }: EventoProcesable): Promise<boolean> {
    const filas = await this.tabla.query<{ id_evento: string }[]>(
      `INSERT INTO "eventos_procesados" ("id_evento", "tipo")
       VALUES ($1, $2)
       ON CONFLICT ("id_evento") DO NOTHING
       RETURNING "id_evento"`,
      [idEvento, tipo],
    );
    return filas.length === 1;
  }
}
