import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { secretoToken, VARIABLE_SECRETO_TOKEN } from '@app/contratos';
import { AutenticacionController } from './api/autenticacion.controller';
import { ServicioAutenticacion } from './aplicacion/servicio-autenticacion';
import { ServicioAutenticacionImpl } from './aplicacion/servicio-autenticacion-impl';
import { CifradorContrasenas } from './dominio/cifrador-contrasenas';
import { EmisorTokens } from './dominio/emisor-tokens';
import { RepositorioUsuarios } from './dominio/repositorio-usuarios';
import { CifradorContrasenasBcrypt } from './infraestructura/cifrador-contrasenas-bcrypt';
import { EmisorTokensJwt } from './infraestructura/emisor-tokens-jwt';
import { RepositorioUsuariosTypeorm } from './infraestructura/repositorio-usuarios-typeorm';
import { SemillaAdmin } from './infraestructura/semilla-admin';
import { SemillaTransportista } from './infraestructura/semilla-transportista';
import { UsuarioEntity } from './infraestructura/usuario.entity';

/**
 * Contexto de autenticación: usuarios e inicio de sesión. Los usuarios se
 * guardan en PostgreSQL; el repositorio en memoria queda para las pruebas.
 */
@Module({
  imports: [
    // Si falta el secreto o es corto, el servicio no arranca.
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: secretoToken({
          [VARIABLE_SECRETO_TOKEN]: config.get<string>(VARIABLE_SECRETO_TOKEN),
        }),
      }),
    }),
    TypeOrmModule.forFeature([UsuarioEntity]),
  ],
  controllers: [AutenticacionController],
  providers: [
    { provide: ServicioAutenticacion, useClass: ServicioAutenticacionImpl },
    { provide: CifradorContrasenas, useClass: CifradorContrasenasBcrypt },
    { provide: EmisorTokens, useClass: EmisorTokensJwt },
    { provide: RepositorioUsuarios, useClass: RepositorioUsuariosTypeorm },
    // Crea el admin al arrancar, después de las migraciones (E3-85).
    SemillaAdmin,
    // Crea la cuenta de la app de transportistas (E3-89).
    SemillaTransportista,
  ],
  // Los usa el contexto de gestores: el email de una solicitud de alta no puede
  // ser el de un usuario que ya existe, y su contraseña se cifra igual.
  exports: [RepositorioUsuarios, CifradorContrasenas],
})
export class AutenticacionModule {}
