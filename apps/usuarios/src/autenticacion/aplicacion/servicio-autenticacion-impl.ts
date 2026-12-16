import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { CifradorContrasenas } from '../dominio/cifrador-contrasenas';
import { Email } from '../dominio/email';
import { EmisorTokens } from '../dominio/emisor-tokens';
import { CredencialesNoValidasError } from '../dominio/errores/credenciales-no-validas.error';
import { RepositorioUsuarios } from '../dominio/repositorio-usuarios';
import {
  Credenciales,
  ErrorInicioSesion,
  ServicioAutenticacion,
} from './servicio-autenticacion';

@Injectable()
export class ServicioAutenticacionImpl extends ServicioAutenticacion {
  constructor(
    private readonly repositorio: RepositorioUsuarios,
    private readonly cifrador: CifradorContrasenas,
    private readonly emisor: EmisorTokens,
  ) {
    super();
  }

  async iniciarSesion({
    email,
    contrasena,
  }: Credenciales): Promise<Either<ErrorInicioSesion, string>> {
    const emailResultado = Email.create(email);
    if (emailResultado.isLeft()) {
      return left(emailResultado.value);
    }

    // La contraseña se compara aunque el usuario no exista, para que las dos
    // respuestas tarden lo mismo y no se sepa qué emails están registrados.
    const usuario = await this.repositorio.findByEmail(emailResultado.value);
    const coincide = await this.cifrador.comparar(
      contrasena,
      usuario?.hashContrasena ?? null,
    );
    if (usuario === null || !coincide) {
      return left(CredencialesNoValidasError.create());
    }

    // El estado se mira después de la contraseña: si no, cualquiera podría
    // averiguar qué emails tienen una cuenta pendiente.
    const activoResultado = usuario.comprobarActivo();
    if (activoResultado.isLeft()) {
      return left(activoResultado.value);
    }

    const token = await this.emisor.emitir({
      usuarioId: usuario.id.value,
      rol: usuario.rol,
      gestorId: usuario.gestorId,
    });
    return right(token);
  }
}
