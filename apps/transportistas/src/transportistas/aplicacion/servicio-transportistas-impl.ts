import { Injectable } from '@nestjs/common';
import { Either, left, right } from '../../compartido/dominio/either';
import { CifradorContrasenas } from '../dominio/cifrador-contrasenas';
import { Contrasena } from '../dominio/contrasena';
import { Email } from '../dominio/email';
import { EmailRepetidoError } from '../dominio/errores/email-repetido.error';
import {
  ErroresPorCampo,
  RegistroNoValidoError,
} from '../dominio/errores/registro-no-valido.error';
import { NombreCompleto } from '../dominio/nombre-completo';
import { RepositorioTransportistas } from '../dominio/repositorio-transportistas';
import { Transportista } from '../dominio/transportista';
import {
  DatosRegistro,
  ErrorRegistro,
  ServicioTransportistas,
} from './servicio-transportistas';

@Injectable()
export class ServicioTransportistasImpl extends ServicioTransportistas {
  constructor(
    private readonly repositorio: RepositorioTransportistas,
    private readonly cifrador: CifradorContrasenas,
  ) {
    super();
  }

  async registrar(
    datos: DatosRegistro,
  ): Promise<Either<ErrorRegistro, Transportista>> {
    const nombreCompleto = NombreCompleto.create(datos.nombreCompleto);
    const email = Email.create(datos.email);
    const contrasena = Contrasena.create(datos.contrasena);

    // Se miran los tres antes de responder, para marcar todos los campos.
    if (nombreCompleto.isLeft() || email.isLeft() || contrasena.isLeft()) {
      const errores: ErroresPorCampo = {};
      if (nombreCompleto.isLeft()) {
        errores.nombreCompleto = nombreCompleto.value.codigo;
      }
      if (email.isLeft()) errores.email = email.value.codigo;
      if (contrasena.isLeft()) errores.contrasena = contrasena.value.codigo;
      return left(RegistroNoValidoError.create(errores));
    }

    if ((await this.repositorio.findByEmail(email.value)) !== null) {
      return left(EmailRepetidoError.create());
    }

    const transportista = Transportista.create({
      nombreCompleto: nombreCompleto.value,
      email: email.value,
      hashContrasena: await this.cifrador.cifrar(contrasena.value.valor),
    });
    await this.repositorio.save(transportista);
    return right(transportista);
  }
}
