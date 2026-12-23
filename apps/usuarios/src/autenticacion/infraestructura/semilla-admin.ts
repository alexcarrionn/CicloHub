import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Contrasena } from '../../gestores/dominio/contrasena';
import { CifradorContrasenas } from '../dominio/cifrador-contrasenas';
import { Email } from '../dominio/email';
import { EstadoUsuario } from '../dominio/estado-usuario';
import { RepositorioUsuarios } from '../dominio/repositorio-usuarios';
import { Rol } from '../dominio/rol';
import { Usuario } from '../dominio/usuario';

/** Variables de entorno con el email y la contraseña del admin inicial. */
export const VARIABLE_EMAIL_ADMIN = 'ADMIN_EMAIL';
export const VARIABLE_CONTRASENA_ADMIN = 'ADMIN_CONTRASENA';

/**
 * Semilla del admin (E3-85): nadie puede darse de alta como admin, así que se
 * crea al arrancar con los datos del entorno. Se ejecuta en
 * `onApplicationBootstrap`, después de que TypeORM haya aplicado las
 * migraciones, y es idempotente: si ya hay un usuario con ese email no lo
 * toca, tampoco su contraseña.
 */
@Injectable()
export class SemillaAdmin implements OnApplicationBootstrap {
  private readonly logger = new Logger(SemillaAdmin.name);

  constructor(
    private readonly config: ConfigService,
    private readonly usuarios: RepositorioUsuarios,
    private readonly cifrador: CifradorContrasenas,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const texto = this.config.get<string>(VARIABLE_EMAIL_ADMIN);
    const contrasena = this.config.get<string>(VARIABLE_CONTRASENA_ADMIN);
    // Sin las dos variables no se crea: así arrancan las pruebas.
    if (!texto && !contrasena) {
      this.logger.warn(
        `Sin ${VARIABLE_EMAIL_ADMIN} ni ${VARIABLE_CONTRASENA_ADMIN}: no se crea el admin inicial`,
      );
      return;
    }
    await this.crearSiNoExiste(texto ?? '', contrasena ?? '');
  }

  /**
   * Con una configuración incompleta o no válida lanza un error y el servicio
   * no arranca, igual que sin secreto para los tokens.
   */
  private async crearSiNoExiste(texto: string, contrasena: string) {
    const email = Email.create(texto);
    if (email.isLeft()) {
      throw new Error(`${VARIABLE_EMAIL_ADMIN} no es un email válido`);
    }
    const valida = Contrasena.create(contrasena);
    if (valida.isLeft()) {
      throw new Error(`${VARIABLE_CONTRASENA_ADMIN} es demasiado corta`);
    }

    if ((await this.usuarios.findByEmail(email.value)) !== null) {
      return;
    }
    const admin = Usuario.create({
      email: email.value,
      hashContrasena: await this.cifrador.cifrar(valida.value.valor),
      rol: Rol.ADMIN,
      estado: EstadoUsuario.ACTIVO,
      gestorId: null,
      datosPersonales: null,
      privacidadAceptadaEn: null,
    });
    // Con rol ADMIN y sin gestor nunca falla: sería un fallo del código.
    if (admin.isLeft()) {
      throw new Error(admin.value.errorMessage);
    }
    await this.usuarios.save(admin.value);
    // El id y no el email: en los logs no van datos personales.
    this.logger.log(`Admin inicial creado (${admin.value.id.value})`);
  }
}
