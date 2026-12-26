import {
  BadRequestException,
  ConflictException,
  HttpException,
} from '@nestjs/common';
import type { ErrorRegistro } from '../aplicacion/servicio-transportistas';
import type { CodigoDatoNoValido } from '../dominio/errores/dato-no-valido.error';
import {
  CampoRegistro,
  RegistroNoValidoError,
} from '../dominio/errores/registro-no-valido.error';

/** Código de cada error que se puede mostrar junto a un campo. */
export type CodigoErrorCampo = CodigoDatoNoValido | 'emailRepetido';

export type ErroresFormulario = Partial<
  Record<CampoRegistro, CodigoErrorCampo>
>;

/** Traduce los errores del dominio a respuestas HTTP. */
export class ErrorHttpMapper {
  static aHttp(error: ErrorRegistro): HttpException {
    if (error instanceof RegistroNoValidoError) {
      return new BadRequestException({ errores: error.errores });
    }
    // Lo que queda es el email repetido.
    const errores: ErroresFormulario = { email: 'emailRepetido' };
    return new ConflictException({ errores });
  }
}
