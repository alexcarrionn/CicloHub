import { Test } from '@nestjs/testing';
import { SaludController } from './salud.controller';

describe('SaludController de préstamos', () => {
  it('responde que el servicio prestamos está en marcha', async () => {
    // Solo el controlador: el módulo completo ya necesita la base de datos.
    const modulo = await Test.createTestingModule({
      controllers: [SaludController],
    }).compile();

    expect(modulo.get(SaludController).comprobar()).toEqual({
      servicio: 'prestamos',
      estado: 'ok',
    });
  });
});
