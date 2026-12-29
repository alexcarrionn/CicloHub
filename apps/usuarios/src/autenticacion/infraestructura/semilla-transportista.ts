import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isUUID } from 'class-validator';
import { Contrasena } from '../../gestores/dominio/contrasena';
import { CifradorContrasenas } from '../dominio/cifrador-contrasenas';
import { Email } from '../dominio/email';
import { EstadoUsuario } from '../dominio/estado-usuario';
import { RepositorioUsuarios } from '../dominio/repositorio-usuarios';
import { Rol } from '../dominio/rol';
import { Usuario } from '../dominio/usuario';

export const VARIABLE_EMAIL_TRANSPORTISTA = 'TRANSPORTISTA_EMAIL';
export const VARIABLE_CONTRASENA_TRANSPORTISTA = 'TRANSPORTISTA_CONTRASENA';
export const VARIABLE_GESTOR_TRANSPORTISTA = 'TRANSPORTISTA_GESTOR_ID';

/**
 * Cuenta con la que la app de transportistas llama a la API (E3-89). No es de
 * una persona: los transportistas se registran en su propia app. Su `gestorId`
 * decide qué estaciones y bicis ve la app.
 *
 * Como la del admin, se crea al arrancar y no toca una cuenta que ya exista.
 * No comprueba que el gestor exista, porque los datos de ejemplo se cargan
 * después de arrancar el servicio.
 */
@Injectable()
export class SemillaTransportista implements OnApplicationBootstrap {
  private readonly logger = new Logger(SemillaTransportista.name);

  constructor(
    private readonly config: ConfigService,
    private readonly usuarios: RepositorioUsuarios,
    private readonly cifrador: CifradorContrasenas,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const texto = this.leer(VARIABLE_EMAIL_TRANSPORTISTA);
    const contrasena = this.leer(VARIABLE_CONTRASENA_TRANSPORTISTA);
    const gestorId = this.leer(VARIABLE_GESTOR_TRANSPORTISTA);
    if (!texto && !contrasena && !gestorId) {
      this.logger.warn(
        `Sin ${VARIABLE_EMAIL_TRANSPORTISTA}: no se crea la cuenta de la app de transportistas`,
      );
      return;
    }
    await this.crearSiNoExiste(texto, contrasena, gestorId);
  }

  private leer(variable: string): string {
    return this.config.get<string>(variable) ?? '';
  }

  /** Con una configuración incompleta o no válida, el servicio no arranca. */
  private async crearSiNoExiste(
    texto: string,
    contrasena: string,
    gestorId: string,
  ): Promise<void> {
    const email = Email.create(texto);
    if (email.isLeft()) {
      throw new Error(`${VARIABLE_EMAIL_TRANSPORTISTA} no es un email válido`);
    }
    const valida = Contrasena.create(contrasena);
    if (valida.isLeft()) {
      throw new Error(
        `${VARIABLE_CONTRASENA_TRANSPORTISTA} es demasiado corta`,
      );
    }
    if (!isUUID(gestorId)) {
      throw new Error(`${VARIABLE_GESTOR_TRANSPORTISTA} no es un UUID`);
    }

    const existente = await this.usuarios.findByEmail(email.value);
    if (existente !== null) {
      // Si no, la app entraría con el rol de otra cuenta, por ejemplo el admin.
      if (existente.rol !== Rol.TRANSPORTISTA) {
        throw new Error(
          `${VARIABLE_EMAIL_TRANSPORTISTA} ya es de una cuenta con otro rol`,
        );
      }
      if (existente.gestorId !== gestorId) {
        this.logger.warn(
          `La cuenta de transportistas ya existe con otro gestor y no se cambia: revisa ${VARIABLE_GESTOR_TRANSPORTISTA}`,
        );
      }
      return;
    }
    const cuenta = Usuario.create({
      email: email.value,
      hashContrasena: await this.cifrador.cifrar(valida.value.valor),
      rol: Rol.TRANSPORTISTA,
      estado: EstadoUsuario.ACTIVO,
      gestorId,
      datosPersonales: null,
      privacidadAceptadaEn: null,
    });
    // Con gestor nunca falla: sería un fallo del código.
    if (cuenta.isLeft()) {
      throw new Error(cuenta.value.errorMessage);
    }
    await this.usuarios.save(cuenta.value);
    this.logger.log(
      `Cuenta de la app de transportistas creada (${cuenta.value.id.value})`,
    );
  }
}
