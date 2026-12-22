import { Module } from '@nestjs/common';
import { AutenticacionModule } from '../autenticacion/autenticacion.module';
import { CodigosActivacionModule } from '../codigos-activacion/codigos-activacion.module';
import { GestoresModule } from '../gestores/gestores.module';
import { CuentasController } from './api/cuentas.controller';
import { ServicioActivacionCuentas } from './aplicacion/servicio-activacion-cuentas';
import { ServicioActivacionCuentasImpl } from './aplicacion/servicio-activacion-cuentas-impl';
import { Transaccion } from './aplicacion/transaccion';
import { TransaccionTypeorm } from './infraestructura/transaccion-typeorm';

/**
 * Activación de cuentas de usuario con un código (E3-24). Va en un contexto
 * propio porque usa piezas de los otros tres, y así ninguno de ellos depende
 * de otro en círculo (gestores ya importa autenticación).
 */
@Module({
  imports: [AutenticacionModule, CodigosActivacionModule, GestoresModule],
  controllers: [CuentasController],
  providers: [
    {
      provide: ServicioActivacionCuentas,
      useClass: ServicioActivacionCuentasImpl,
    },
    { provide: Transaccion, useClass: TransaccionTypeorm },
  ],
})
export class CuentasModule {}
