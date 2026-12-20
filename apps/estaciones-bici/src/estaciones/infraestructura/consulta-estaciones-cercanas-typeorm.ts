import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EstadoAnclaje } from '../dominio/estado-anclaje';
import { EstadoBici } from '../../bicicletas/dominio/estado-bici';
import {
  ConsultaEstacionesCercanas,
  EstacionCatalogo,
} from '../aplicacion/consulta-estaciones-cercanas';
import { AnclajeEntity } from './anclaje.entity';
import { BicicletaEntity } from '../../bicicletas/infraestructura/bicicleta.entity';
import { EstacionEntity } from './estacion.entity';

/** Consultas PostgreSQL para los datos estáticos y el recuento en vivo. */
@Injectable()
export class ConsultaEstacionesCercanasTypeorm extends ConsultaEstacionesCercanas {
  constructor(
    @InjectRepository(EstacionEntity)
    private readonly estaciones: Repository<EstacionEntity>,
    @InjectRepository(AnclajeEntity)
    private readonly anclajes: Repository<AnclajeEntity>,
  ) {
    super();
  }

  async buscarCatalogoPorGestor(gestorId: string): Promise<EstacionCatalogo[]> {
    const estaciones = await this.estaciones.findBy({ gestorId });
    return estaciones.map((estacion) => ({
      id: estacion.id,
      nombre: estacion.nombre,
      codigoPostal: estacion.codigoPostal,
      latitud: estacion.latitud,
      longitud: estacion.longitud,
      capacidad: estacion.capacidad,
      estado: estacion.estado,
    }));
  }

  async contarBicicletasDisponibles(
    gestorId: string,
    estacionIds: string[],
  ): Promise<Map<string, number>> {
    if (estacionIds.length === 0) {
      return new Map();
    }

    const recuentos = await this.anclajes
      .createQueryBuilder('anclaje')
      .innerJoin('anclaje.estacion', 'estacion')
      .leftJoin(
        BicicletaEntity,
        'bicicleta',
        'bicicleta.id = anclaje.bicicletaId AND bicicleta.gestorId = estacion.gestorId AND bicicleta.estado = :estadoBici',
        { estadoBici: EstadoBici.DISPONIBLE },
      )
      .select('estacion.id', 'estacionId')
      .addSelect('COUNT(bicicleta.id)', 'cantidad')
      .where('estacion.gestorId = :gestorId', { gestorId })
      .andWhere('estacion.id IN (:...estacionIds)', { estacionIds })
      .andWhere('anclaje.estado = :estadoAnclaje', {
        estadoAnclaje: EstadoAnclaje.OPERATIVO,
      })
      .groupBy('estacion.id')
      .getRawMany<{ estacionId: string; cantidad: string }>();

    return new Map(
      recuentos.map(({ estacionId, cantidad }) => [
        estacionId,
        Number(cantidad),
      ]),
    );
  }

  async invalidarCatalogo(_gestorId: string): Promise<void> {
    // El adaptador Redis que envuelve esta consulta gestiona la invalidación.
  }
}
