import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { Coordenadas } from '../dominio/coordenadas';
import { CoordenadasNoValidasError } from '../dominio/errores/coordenadas-no-validas.error';
import { EstadoEstacion } from '../dominio/estado-estacion';
import { ConsultaEstacionesCercanas } from './consulta-estaciones-cercanas';
import {
  EstacionCercana,
  ServicioEstacionesCercanas,
  SolicitudEstacionesCercanas,
} from './servicio-estaciones-cercanas';

const RADIO_PREDETERMINADO_KM = 1;
const METROS_POR_KILOMETRO = 1000;

@Injectable()
export class ServicioEstacionesCercanasImpl extends ServicioEstacionesCercanas {
  constructor(private readonly consulta: ConsultaEstacionesCercanas) {
    super();
  }

  async buscar({
    gestorId,
    latitud,
    longitud,
    radioKm = RADIO_PREDETERMINADO_KM,
  }: SolicitudEstacionesCercanas): Promise<
    Either<CoordenadasNoValidasError, EstacionCercana[]>
  > {
    const coordenadasUsuario = Coordenadas.create({ latitud, longitud });
    if (coordenadasUsuario.isLeft()) {
      return left(coordenadasUsuario.value);
    }

    const radioMetros = radioKm * METROS_POR_KILOMETRO;
    const catalogo = await this.consulta.buscarCatalogoPorGestor(gestorId);
    const estacionesCercanas = catalogo
      // Las dadas de baja no se usan: el usuario no puede ir a por una bici (E3-109)
      .filter((estacion) => estacion.estado !== EstadoEstacion.BAJA)
      .map((estacion) => {
        const coordenadasEstacion = Coordenadas.create({
          latitud: estacion.latitud,
          longitud: estacion.longitud,
        });
        if (coordenadasEstacion.isLeft()) {
          throw new Error('La estación almacenada tiene coordenadas inválidas');
        }

        const distanciaMetros = coordenadasEstacion.value.distanciaEnMetros(
          coordenadasUsuario.value,
        );

        return { ...estacion, distanciaMetros };
      })
      .filter((estacion) => estacion.distanciaMetros < radioMetros)
      .sort(
        (primera, segunda) => primera.distanciaMetros - segunda.distanciaMetros,
      );

    if (estacionesCercanas.length === 0) {
      return right([]);
    }

    const disponibilidad = await this.consulta.contarBicicletasDisponibles(
      gestorId,
      estacionesCercanas.map((estacion) => estacion.id),
    );

    return right(
      estacionesCercanas.map((estacion) => ({
        ...estacion,
        bicicletasDisponibles: disponibilidad.get(estacion.id) ?? 0,
      })),
    );
  }
}
