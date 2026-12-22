import { Test } from '@nestjs/testing';
import { SaludController } from './salud.controller';

describe('SaludController de incidencias', () => {
  it('responde que el servicio incidencias está en marcha', async () => {
    const modulo = await Test.createTestingModule({
      controllers: [SaludController],
    }).compile();

    expect(modulo.get(SaludController).comprobar()).toEqual({
      servicio: 'incidencias',
      estado: 'ok',
    });
  });
});
