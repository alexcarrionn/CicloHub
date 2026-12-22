import { Injectable } from '@nestjs/common';
import { Either, left, right, UnexpectedError } from '@app/shared';
import { CifradorContrasenas } from '../../autenticacion/dominio/cifrador-contrasenas';
import { DatosPersonales } from '../../autenticacion/dominio/datos-personales';
import { Email } from '../../autenticacion/dominio/email';
import { EmailYaRegistradoError } from '../../autenticacion/dominio/errores/email-ya-registrado.error';
import { RepositorioUsuarios } from '../../autenticacion/dominio/repositorio-usuarios';
import { Usuario } from '../../autenticacion/dominio/usuario';
import { Codigo } from '../../codigos-activacion/dominio/codigo';
import { CodigoActivacionNoEncontradoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-no-encontrado.error';
import { Reloj } from '../../codigos-activacion/dominio/reloj';
import { Contrasena } from '../../gestores/dominio/contrasena';
import { RepositorioSolicitudesAlta } from '../../gestores/dominio/repositorio-solicitudes-alta';
import {
  DatosActivacion,
  ErrorActivacionCuenta,
  ServicioActivacionCuentas,
} from './servicio-activacion-cuentas';
import { Transaccion } from './transaccion';
import { RepositorioCodigosActivacion } from '../../codigos-activacion/dominio/repositorio-codigos-activacion';
import { CodigoActivacion } from '../../codigos-activacion/dominio/codigo-activacion';
import { CodigoActivacionYaUsadoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-ya-usado.error';
import { CodigoActivacionCaducadoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-caducado.error';

/** Zona horaria en la que se cuentan los días (la edad mínima). */
const ZONA_HORARIA = 'Europe/Madrid';

type ErrorCodigo =
  | CodigoActivacionNoEncontradoError
  | CodigoActivacionYaUsadoError
  | CodigoActivacionCaducadoError;

@Injectable()
export class ServicioActivacionCuentasImpl extends ServicioActivacionCuentas {
  constructor(
    private readonly usuarios: RepositorioUsuarios,
    private readonly solicitudes: RepositorioSolicitudesAlta,
    private readonly cifrador: CifradorContrasenas,
    private readonly transaccion: Transaccion,
    private readonly reloj: Reloj,
    private readonly codigos: RepositorioCodigosActivacion,
  ) {
    super();
  }

  async activar(
    datos: DatosActivacion,
  ): Promise<Either<ErrorActivacionCuenta, Usuario>> {
    // 1. Validar la entrada: no se consulta nada si algo está mal.
    const emailResultado = Email.create(datos.email);
    if (emailResultado.isLeft()) {
      return left(emailResultado.value);
    }
    const contrasenaResultado = Contrasena.create(datos.contrasena);
    if (contrasenaResultado.isLeft()) {
      return left(contrasenaResultado.value);
    }
    const codigoResultado = Codigo.create(datos.codigo);
    if (codigoResultado.isLeft()) {
      // Mal escrito o inexistente es lo mismo para quien activa: no vale.
      return left(CodigoActivacionNoEncontradoError.create());
    }
    const datosPersonalesResultado = DatosPersonales.create({
      nombre: datos.nombre,
      apellidos: datos.apellidos,
      telefono: datos.telefono,
      fechaNacimiento: datos.fechaNacimiento,
    });
    if (datosPersonalesResultado.isLeft()) {
      return left(datosPersonalesResultado.value);
    }
    const email = emailResultado.value;

    try {
      const ahora = this.reloj.ahora();

      // 2. Primero el código: con uno inventado no se llega a mirar el email,
      // y así nadie puede averiguar qué emails tienen cuenta.
      const codigoUsable = await this.buscarCodigoUsable(
        codigoResultado.value,
        ahora,
      );
      if (codigoUsable.isLeft()) {
        return left(codigoUsable.value);
      }

      // 3. El email no puede ser de otro usuario ni de una solicitud pendiente.
      if (await this.emailYaUsado(email)) {
        return left(EmailYaRegistradoError.create());
      }

      // 4. Se cifra fuera de la transacción: bcrypt es lento a propósito y
      // no conviene tener la transacción abierta mientras tanto.
      const hashContrasena = await this.cifrador.cifrar(
        contrasenaResultado.value.valor,
      );

      // 5. Usar el código y crear el usuario, todo o nada.
      return await this.transaccion.ejecutar(async ({ usuarios, codigos }) => {
        const codigoActivacion = await codigos.findByCodigoParaModificar(
          codigoResultado.value,
        );
        if (codigoActivacion === null) {
          return left(CodigoActivacionNoEncontradoError.create());
        }
        const usuarioResultado = Usuario.activarConCodigo({
          email,
          hashContrasena,
          gestorId: codigoActivacion.gestorId,
          datosPersonales: datosPersonalesResultado.value,
          aceptaPrivacidad: datos.aceptaPrivacidad,
          ahora,
          hoy: ServicioActivacionCuentasImpl.diaEnMadrid(ahora),
        });
        if (usuarioResultado.isLeft()) {
          return left(usuarioResultado.value);
        }
        // El código se marca el último: `usar` cambia el agregado, y solo
        // debe cambiar si el usuario se va a crear.
        const usado = codigoActivacion.usar(ahora);
        if (usado.isLeft()) {
          return left(usado.value);
        }
        // Si otra activación con el mismo email se ha adelantado, el índice
        // único lo detecta. El código aún no se ha guardado.
        const guardado = await usuarios.guardarNuevo(usuarioResultado.value);
        if (guardado.isLeft()) {
          return left(guardado.value);
        }
        await codigos.save(codigoActivacion);
        return right(usuarioResultado.value);
      });
    } catch (error) {
      return left(UnexpectedError.create(error));
    }
  }

  /** Mismo criterio que la solicitud de alta del gestor (E3-19). */
  private async emailYaUsado(email: Email): Promise<boolean> {
    const [pendiente, usuario] = await Promise.all([
      this.solicitudes.findPendienteByEmail(email),
      this.usuarios.findByEmail(email),
    ]);
    return pendiente !== null || usuario !== null;
  }

  /** Día de `instante` en hora de Madrid, como AAAA-MM-DD. */
  private static diaEnMadrid(instante: Date): string {
    // El formato en-CA da justo AAAA-MM-DD.
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONA_HORARIA,
    }).format(instante);
  }

  /** Busca el código, sin bloquearlo, y comprueba que se puede usar. */
  private async buscarCodigoUsable(
    codigo: Codigo,
    ahora: Date,
  ): Promise<Either<ErrorCodigo, CodigoActivacion>> {
    const codigoActivacion = await this.codigos.findByCodigo(codigo);
    if (codigoActivacion === null) {
      return left(CodigoActivacionNoEncontradoError.create());
    }
    const comprobacion = codigoActivacion.comprobarUso(ahora);
    if (comprobacion.isLeft()) {
      return left(comprobacion.value);
    }
    return right(codigoActivacion);
  }
}
