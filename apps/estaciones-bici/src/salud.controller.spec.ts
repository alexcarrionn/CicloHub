import { Test } from '@nestjs/testing';
import { EventBusPort } from '@app/shared';
import { SaludController } from './salud.controller';
import {
  EstacionesBiciModule,
  PERSISTENCIA_ESTACIONES_BICI,
} from './estaciones-bici.module';
import { SinBaseDeDatosModule } from '../test/sin-base-de-datos.module';
import { ClienteRedisPort } from './estaciones/infraestructura/cliente-redis.port';
import { ClienteRedisDePrueba } from '../test/cliente-redis-de-prueba';
import { BusEventosEnMemoria } from '../test/bus-eventos-en-memoria';

describe('SaludController de estaciones y bicicletas', () => {
  beforeAll(() => {
    process.env.JWT_SECRET = 'secreto-solo-para-las-pruebas-unitarias';
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
  });

  it('responde que el servicio estaciones-bici está en marcha', async () => {
    // Se compila el módulo completo para comprobar también su configuración.
    const modulo = await Test.createTestingModule({
      imports: [EstacionesBiciModule],
    })
      .overrideModule(PERSISTENCIA_ESTACIONES_BICI)
      .useModule(SinBaseDeDatosModule)
      .overrideProvider(ClienteRedisPort)
      .useValue(new ClienteRedisDePrueba())
      .overrideProvider(EventBusPort)
      .useValue(new BusEventosEnMemoria())
      .compile();

    expect(modulo.get(SaludController).comprobar()).toEqual({
      servicio: 'estaciones-bici',
      estado: 'ok',
    });
  });
});
