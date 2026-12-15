import { Test } from '@nestjs/testing';
import { SaludController } from './salud.controller';

describe('SaludController de estaciones y bicicletas', () => {
  it('responde que el servicio estaciones-bici está en marcha', async () => {
    // Solo el controlador: el módulo completo ya necesita la base de datos.
    const modulo = await Test.createTestingModule({
      controllers: [SaludController],
    }).compile();

    expect(modulo.get(SaludController).comprobar()).toEqual({
      servicio: 'estaciones-bici',
      estado: 'ok',
    });
  });
});
