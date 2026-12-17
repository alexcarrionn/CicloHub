import { migracionesDeCarpeta } from '@app/persistencia';
import { MIGRACIONES } from '.';

describe('MIGRACIONES de estaciones-bici', () => {
  it('incluye todas las migraciones de la carpeta', async () => {
    const enLaLista = MIGRACIONES.map((migracion) => migracion.name).sort();

    expect(enLaLista).toEqual(await migracionesDeCarpeta(__dirname));
  });
});
