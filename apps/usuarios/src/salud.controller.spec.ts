import { Test } from '@nestjs/testing';
import { SaludController } from './salud.controller';

describe('SaludController de usuarios', () => {
  it('responde que el servicio usuarios está en marcha', async () => {
    // Solo el controlador: el módulo completo ya necesita la base de datos.
    const modulo = await Test.createTestingModule({
      controllers: [SaludController],
    }).compile();

    expect(modulo.get(SaludController).comprobar()).toEqual({
      servicio: 'usuarios',
      estado: 'ok',
    });
  });
});
