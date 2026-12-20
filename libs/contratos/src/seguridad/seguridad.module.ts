import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AutenticacionGuard } from './autenticacion.guard';
import { RolesGuard } from './roles';
import { secretoToken } from './token';

/**
 * Lo importa el módulo de cada contexto con endpoints protegidos. Registra el
 * `JwtService` con el secreto de `JWT_SECRET` (si falta o es corto, el
 * servicio no arranca) y exporta los dos guards.
 */
@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({ secret: secretoToken() }),
    }),
  ],
  providers: [AutenticacionGuard, RolesGuard],
  exports: [JwtModule, AutenticacionGuard, RolesGuard],
})
export class SeguridadModule {}
