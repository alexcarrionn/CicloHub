import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { EstadoIncidencia } from '../dominio/estado-incidencia';
import { TipoIncidencia } from '../dominio/tipo-incidencia';

/**
 * Documento de la colección `incidencias` de MongoDB: el modelo de lectura
 * que mantiene el proyector. `_id` es el UUID de la incidencia, no un
 * ObjectId, para que reproducir un evento caiga siempre en el mismo
 * documento.
 */
@Schema({ collection: 'incidencias', versionKey: false })
export class IncidenciaEntity {
  @Prop({ type: String, required: true })
  _id!: string;

  @Prop({ type: String, required: true, enum: Object.values(TipoIncidencia) })
  tipo!: TipoIncidencia;

  @Prop({ required: true })
  gestorId!: string;

  @Prop({ required: true })
  bicicletaId!: string;

  @Prop({ required: true })
  estacionId!: string;

  @Prop({ required: true })
  usuarioId!: string;

  @Prop({ required: true })
  descripcion!: string;

  @Prop({ type: String, required: true, enum: Object.values(EstadoIncidencia) })
  estado!: EstadoIncidencia;

  @Prop({ required: true })
  creadaEn!: Date;
}

export const IncidenciaSchema = SchemaFactory.createForClass(IncidenciaEntity);

// Multi-tenant: la lista del gestor filtra por gestorId y ordena por fecha.
IncidenciaSchema.index({ gestorId: 1, creadaEn: -1 });
