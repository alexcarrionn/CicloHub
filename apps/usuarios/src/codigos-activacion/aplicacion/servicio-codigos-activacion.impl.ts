import { Injectable } from '@nestjs/common';
import { Either, left, right, UnexpectedError } from '../dominio/provisional';
import { CodigoActivacion } from '../dominio/codigo-activacion';
import { CodigoActivacionNoGeneradoError } from '../dominio/errores/codigo-activacion-no-generado.error';
import { GeneradorCodigo } from '../dominio/generador-codigo';
import { Reloj } from '../dominio/reloj';
import { RepositorioCodigosActivacion } from '../dominio/repositorio-codigos-activacion';
import { ServicioCodigosActivacion } from './servicio-codigos-activacion';

/** Veces que se genera un código nuevo si el anterior ya existía. */
export const INTENTOS_GENERAR_CODIGO = 5;

@Injectable()
export class ServicioCodigosActivacionImpl extends ServicioCodigosActivacion {
  constructor(
    private readonly repositorio: RepositorioCodigosActivacion,
    private readonly generador: GeneradorCodigo,
    private readonly reloj: Reloj,
  ) {
    super();
  }

  async generar(
    gestorId: string,
  ): Promise<
    Either<CodigoActivacionNoGeneradoError | UnexpectedError, CodigoActivacion>
  > {
    try {
      for (let intento = 0; intento < INTENTOS_GENERAR_CODIGO; intento += 1) {
        const codigo = this.generador.generar();
        // Los intentos van uno detrás de otro: cada uno depende del anterior.
        // eslint-disable-next-line no-await-in-loop
        if (!(await this.repositorio.existeCodigo(codigo))) {
          const codigoActivacion = CodigoActivacion.create({
            codigo,
            gestorId,
            ahora: this.reloj.ahora(),
          });
          // eslint-disable-next-line no-await-in-loop
          await this.repositorio.save(codigoActivacion);
          return right(codigoActivacion);
        }
      }
      return left(CodigoActivacionNoGeneradoError.create());
    } catch (error) {
      return left(UnexpectedError.create(error));
    }
  }
}
