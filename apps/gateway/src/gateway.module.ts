import { Module } from '@nestjs/common';
import { SaludController } from './salud/salud.controller';

/**
 * Pasarela de API: la única app que se publica hacia fuera. Hace de proxy
 * inverso por HTTP hacia cada microservicio (E3-138) y comprueba el JWT antes
 * de reenviar. Los eventos entre servicios no pasan por aquí: van por Kafka.
 */
@Module({
  controllers: [SaludController],
})
export class GatewayModule {}
