import { Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SaludController } from './salud.controller';
import {
  EstacionesBiciModule,
  PERSISTENCIA_ESTACIONES_BICI,
} from './estaciones-bici.module';

/** Sustituye a la conexión con PostgreSQL, que esta prueba no necesita. */
@Module({})
class SinBaseDeDatosModule {}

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
      .compile();

    expect(modulo.get(SaludController).comprobar()).toEqual({
      servicio: 'estaciones-bici',
      estado: 'ok',
    });
  });
});
