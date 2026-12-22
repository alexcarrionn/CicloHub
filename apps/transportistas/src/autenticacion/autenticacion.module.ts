import { Module } from '@nestjs/common';
import { AutenticacionController } from './api/autenticacion.controller';

@Module({
  controllers: [AutenticacionController],
})
export class AutenticacionModule {}
