import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { CifradorContrasenas } from '../../autenticacion/dominio/cifrador-contrasenas';
import { Email } from '../../autenticacion/dominio/email';
import { RepositorioUsuarios } from '../../autenticacion/dominio/repositorio-usuarios';
import { Contrasena } from '../dominio/contrasena';
import { SolicitudDuplicadaError } from '../dominio/errores/solicitud-duplicada.error';
import { Plan } from '../dominio/plan';
import { RepositorioSolicitudesAlta } from '../dominio/repositorio-solicitudes-alta';
import { SolicitudAlta } from '../dominio/solicitud-alta';
import {
  DatosNuevaSolicitud,
  ErrorSolicitudAlta,
  ServicioSolicitudesAlta,
} from './servicio-solicitudes-alta';

@Injectable()
export class ServicioSolicitudesAltaImpl extends ServicioSolicitudesAlta {
  constructor(
    private readonly solicitudes: RepositorioSolicitudesAlta,
    private readonly usuarios: RepositorioUsuarios,
    private readonly cifrador: CifradorContrasenas,
  ) {
    super();
  }

  async solicitar(
    datos: DatosNuevaSolicitud,
  ): Promise<Either<ErrorSolicitudAlta, SolicitudAlta>> {
    const emailResultado = Email.create(datos.email);
    if (emailResultado.isLeft()) {
      return left(emailResultado.value);
    }
    const planResultado = Plan.create(datos.plan);
    if (planResultado.isLeft()) {
      return left(planResultado.value);
    }
    const contrasenaResultado = Contrasena.create(datos.contrasena);
    if (contrasenaResultado.isLeft()) {
      return left(contrasenaResultado.value);
    }
    const email = emailResultado.value;

    if (await this.emailYaUsado(email)) {
      return left(SolicitudDuplicadaError.create());
    }

    const solicitudResultado = SolicitudAlta.solicitar({
      nombre: datos.nombre,
      apellidos: datos.apellidos,
      organizacion: datos.organizacion,
      telefono: datos.telefono,
      email,
      hashContrasena: await this.cifrador.cifrar(
        contrasenaResultado.value.valor,
      ),
      plan: planResultado.value,
    });
    if (solicitudResultado.isLeft()) {
      return left(solicitudResultado.value);
    }

    const guardada = await this.solicitudes.guardarNueva(
      solicitudResultado.value,
    );
    if (guardada.isLeft()) {
      return left(guardada.value);
    }
    return right(solicitudResultado.value);
  }

  /**
   * Hay otra solicitud pendiente o ya hay un usuario (de cualquier rol) con
   * ese email. Una solicitud rechazada no cuenta: se puede volver a pedir.
   */
  private async emailYaUsado(email: Email): Promise<boolean> {
    const [pendiente, usuario] = await Promise.all([
      this.solicitudes.findPendienteByEmail(email),
      this.usuarios.findByEmail(email),
    ]);
    return pendiente !== null || usuario !== null;
  }
}
