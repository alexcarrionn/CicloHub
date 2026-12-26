import { Injectable } from '@nestjs/common';
import { Either, left, right } from '../../compartido/dominio/either';
import { CifradorContrasenas } from '../../transportistas/dominio/cifrador-contrasenas';
import { Email } from '../../transportistas/dominio/email';
import { RepositorioTransportistas } from '../../transportistas/dominio/repositorio-transportistas';
import { Transportista } from '../../transportistas/dominio/transportista';
import { CredencialesIncorrectasError } from '../dominio/errores/credenciales-incorrectas.error';
import { Credenciales, ServicioAutenticacion } from './servicio-autenticacion';

@Injectable()
export class ServicioAutenticacionImpl extends ServicioAutenticacion {
  constructor(
    private readonly repositorio: RepositorioTransportistas,
    private readonly cifrador: CifradorContrasenas,
  ) {
    super();
  }

  async validar(
    credenciales: Credenciales,
  ): Promise<Either<CredencialesIncorrectasError, Transportista>> {
    const email = Email.create(credenciales.email);
    const transportista = email.isRight()
      ? await this.repositorio.findByEmail(email.value)
      : null;

    // Se compara aunque la cuenta no exista, para que tarde lo mismo.
    const coincide = await this.cifrador.comparar(
      credenciales.contrasena,
      transportista?.hashContrasena ?? null,
    );
    if (transportista === null || !coincide) {
      return left(CredencialesIncorrectasError.create());
    }
    return right(transportista);
  }
}
