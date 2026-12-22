import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

/**
 * Conexión con MongoDB, donde vive el modelo de lectura de incidencias. La
 * URL sale de `MONGODB_URI` (en Docker, el replica set `rs0`).
 */
export const MONGO_INCIDENCIAS = MongooseModule.forRootAsync({
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    uri: config.getOrThrow<string>('MONGODB_URI'),
  }),
});
