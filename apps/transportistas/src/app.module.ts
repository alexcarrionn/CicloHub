import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { InformesModule } from './informes/informes.module';

@Module({
  imports: [InformesModule],
  controllers: [AppController],
})
export class AppModule {}
