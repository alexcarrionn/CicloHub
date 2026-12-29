import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  FiltrosIncidencias,
  ResumenIncidencia,
  VistaIncidencias,
} from '../aplicacion/vista-incidencias';
import { IncidenciaEntity } from './incidencia.entity';
import { IncidenciaVistaMapper } from './incidencia-vista.mapper';

/** La escritura no se da por buena hasta que está en la mayoría del replica set. */
const ESCRITURA_SEGURA = { w: 'majority' as const, j: true, wtimeout: 5000 };

/** Modelo de lectura de incidencias en MongoDB. */
@Injectable()
export class VistaIncidenciasMongo extends VistaIncidencias {
  constructor(
    @InjectModel(IncidenciaEntity.name)
    private readonly modelo: Model<IncidenciaEntity>,
  ) {
    super();
  }

  /** `upsert`: crea el documento o lo sobrescribe con los mismos datos. */
  async guardar(resumen: ResumenIncidencia): Promise<void> {
    const { _id: id, ...campos } = IncidenciaVistaMapper.aPersistencia(resumen);
    await this.modelo
      .updateOne(
        { _id: id },
        { $set: campos },
        { upsert: true, writeConcern: ESCRITURA_SEGURA },
      )
      .exec();
  }

  async listarDeGestor(
    gestorId: string,
    { estado, tipo }: FiltrosIncidencias = {},
  ): Promise<ResumenIncidencia[]> {
    const documentos = await this.modelo
      .find({ gestorId, ...(estado && { estado }), ...(tipo && { tipo }) })
      .sort({ creadaEn: -1 })
      .lean<IncidenciaEntity[]>()
      .exec();
    return documentos.map((documento) =>
      IncidenciaVistaMapper.aDominio(documento),
    );
  }

  /**
   * Borra los documentos y se asegura de que el índice por gestor existe: si
   * alguien ha borrado la colección a mano, Mongoose no lo vuelve a crear
   * hasta reiniciar el servicio.
   */
  async vaciar(): Promise<void> {
    await this.modelo.deleteMany({}).exec();
    await this.modelo.createIndexes();
  }
}
