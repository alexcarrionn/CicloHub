import { Injectable } from '@nestjs/common';
import { Either, left, right } from '@app/shared';
import { EstadoUsuario } from '../../autenticacion/dominio/estado-usuario';
import { Rol } from '../../autenticacion/dominio/rol';
import { Usuario } from '../../autenticacion/dominio/usuario';
import { Reloj } from '../../codigos-activacion/dominio/reloj';
import { SolicitudDuplicadaError } from '../dominio/errores/solicitud-duplicada.error';
import { SolicitudNoEncontradaError } from '../dominio/errores/solicitud-no-encontrada.error';
import { Gestor } from '../dominio/gestor';
import { RepositorioSolicitudesAlta } from '../dominio/repositorio-solicitudes-alta';
import { SolicitudAlta } from '../dominio/solicitud-alta';
import {
  Autorizacion,
  ErrorAutorizacion,
  ErrorRevision,
  ServicioRevisionSolicitudes,
} from './servicio-revision-solicitudes';
import { RepositoriosTransaccion, Transaccion } from './transaccion';

@Injectable()
export class ServicioRevisionSolicitudesImpl extends ServicioRevisionSolicitudes {
  constructor(
    private readonly solicitudes: RepositorioSolicitudesAlta,
    private readonly transaccion: Transaccion,
    private readonly reloj: Reloj,
  ) {
    super();
  }

  listarPendientes(): Promise<SolicitudAlta[]> {
    return this.solicitudes.findPendientes();
  }

  autorizar(
    solicitudId: string,
  ): Promise<Either<ErrorAutorizacion, Autorizacion>> {
    // La solicitud, el gestor, su usuario y el evento se guardan juntos o nada
    return this.transaccion.ejecutar((repositorios) =>
      this.autorizarEn(solicitudId, repositorios),
    );
  }

  rechazar(solicitudId: string): Promise<Either<ErrorRevision, SolicitudAlta>> {
    // En transacción para bloquear la fila mientras se revisa
    return this.transaccion.ejecutar(async ({ solicitudes }) => {
      const solicitud = await solicitudes.findByIdParaRevisar(solicitudId);
      if (solicitud === null) {
        return left(SolicitudNoEncontradaError.create());
      }
      const rechazo = solicitud.rechazar();
      if (rechazo.isLeft()) {
        return left(rechazo.value);
      }
      await solicitudes.save(solicitud);
      return right(solicitud);
    });
  }

  private async autorizarEn(
    solicitudId: string,
    { solicitudes, gestores, usuarios, outbox }: RepositoriosTransaccion,
  ): Promise<Either<ErrorAutorizacion, Autorizacion>> {
    const solicitud = await solicitudes.findByIdParaRevisar(solicitudId);
    if (solicitud === null) {
      return left(SolicitudNoEncontradaError.create());
    }
    // Al solicitar se comprobó, pero mientras estaba pendiente alguien ha
    // podido crear una cuenta con ese email (por ejemplo, con un código). Va
    // antes de autorizar para no devolver un error con la solicitud cambiada,
    // y solo si está pendiente: una ya autorizada tiene la cuenta de su gestor.
    if (
      solicitud.estaPendiente() &&
      (await usuarios.findByEmail(solicitud.email)) !== null
    ) {
      return left(SolicitudDuplicadaError.create());
    }
    const autorizacion = solicitud.autorizar();
    if (autorizacion.isLeft()) {
      return left(autorizacion.value);
    }

    const gestor = Gestor.darDeAlta(
      { organizacion: solicitud.organizacion, plan: solicitud.plan },
      this.reloj.ahora(),
    );
    const usuario = ServicioRevisionSolicitudesImpl.usuarioDelGestor(
      solicitud,
      gestor,
    );

    // La cuenta va la primera: si a la vez se ha creado otra con ese email, lo
    // detecta el índice único y todavía no se ha guardado nada más.
    const guardado = await usuarios.guardarNuevo(usuario);
    if (guardado.isLeft()) {
      return left(SolicitudDuplicadaError.create());
    }
    await solicitudes.save(solicitud);
    await gestores.save(gestor);
    // GestorAutorizado va al Outbox en la misma transacción: si el servicio se
    // cae, el relay lo publicará al volver, y si algo falla no se publica.
    await outbox.guardarEventos(gestor.pullDomainEvents());
    return right({ solicitud, gestor });
  }

  /**
   * Cuenta con la que el gestor inicia sesión: el email y la contraseña de su
   * solicitud, ya activa. Un GESTOR no necesita datos personales.
   */
  private static usuarioDelGestor(
    solicitud: SolicitudAlta,
    gestor: Gestor,
  ): Usuario {
    const resultado = Usuario.create({
      email: solicitud.email,
      hashContrasena: solicitud.hashContrasena,
      rol: Rol.GESTOR,
      estado: EstadoUsuario.ACTIVO,
      gestorId: gestor.id.toString(),
      datosPersonales: null,
      privacidadAceptadaEn: null,
    });
    // Con rol GESTOR y gestorId nunca falla: si pasa, es un fallo del código
    // y la excepción deshace la transacción.
    // Stryker disable ConditionalExpression,BlockStatement,CallExpression,StringLiteral: ninguna solicitud puede llegar a esta rama
    if (resultado.isLeft()) {
      throw new Error(
        `No se ha podido crear el usuario del gestor: ${resultado.value.errorMessage}`,
      );
    }
    // Stryker restore all
    return resultado.value;
  }
}
