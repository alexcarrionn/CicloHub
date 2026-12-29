import { BicicletaEnOtraEstacionError } from './bicicleta-en-otra-estacion.error';
import { EstacionDadaDeBajaError } from './estacion-dada-de-baja.error';

// Los mensajes llegan al cliente junto al código: que no se queden vacíos.
describe('Errores de la recogida y la entrega (E3-91, E3-132)', () => {
  it.each([
    [
      BicicletaEnOtraEstacionError.create(),
      'La bicicleta no está en esa estación',
    ],
    [EstacionDadaDeBajaError.create(), 'La estación está dada de baja'],
  ])('%#: lleva su mensaje', (error, mensaje) => {
    expect(error.errorMessage).toBe(mensaje);
  });
});
