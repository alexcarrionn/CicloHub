import { Injectable } from '@nestjs/common';
import { type Either, left, right } from '../../compartido/dominio/either';
import { CatalogoEstaciones } from '../dominio/catalogo-estaciones';
import { EstacionNoEncontradaError } from '../dominio/errores/estacion-no-encontrada.error';
import { ListadoEstaciones } from '../dominio/listado-estaciones';
import { RepositorioInscripciones } from '../dominio/repositorio-inscripciones';
import { ServicioEstaciones } from './servicio-estaciones';

@Injectable()
export class ServicioEstacionesImpl extends ServicioEstaciones {
  constructor(
    private readonly catalogo: CatalogoEstaciones,
    private readonly inscripciones: RepositorioInscripciones,
  ) {
    super();
  }

  async listar(
    transportistaId: string,
    texto: string,
  ): Promise<ListadoEstaciones> {
    const [estaciones, idsInscritas] = await Promise.all([
      this.catalogo.listar(),
      this.inscripciones.estacionesDe(transportistaId),
    ]);
    return ListadoEstaciones.crear(estaciones, idsInscritas).buscar(texto);
  }

  async inscribir(
    transportistaId: string,
    estacionId: string,
  ): Promise<Either<EstacionNoEncontradaError, void>> {
    const [estaciones, inscrito] = await Promise.all([
      this.catalogo.listar(),
      this.estaInscrito(transportistaId, estacionId),
    ]);
    if (!estaciones.some(({ id }) => id === estacionId)) {
      return left(EstacionNoEncontradaError.create());
    }
    if (!inscrito) {
      await this.inscripciones.inscribir(transportistaId, estacionId);
    }
    return right(undefined);
  }

  // Sin mirar el catálogo: también vale para una estación dada de baja.
  desinscribir(transportistaId: string, estacionId: string): Promise<void> {
    return this.inscripciones.desinscribir(transportistaId, estacionId);
  }

  async estaInscrito(
    transportistaId: string,
    estacionId: string,
  ): Promise<boolean> {
    const ids = await this.inscripciones.estacionesDe(transportistaId);
    return ids.includes(estacionId);
  }
}
