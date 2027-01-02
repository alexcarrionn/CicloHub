import type { AnclajesEstacion } from '../../estaciones/dominio/anclajes-estacion';
import { resumirOcupacion } from './datos-graficas';

const ANCLAJES: AnclajesEstacion = {
  estacionId: 'estacion-1',
  capacidad: 7,
  capacidadUtil: 6,
  anclajes: [
    {
      numero: 1,
      estado: 'OPERATIVO',
      bicicletaId: 'bici-1',
      bicicletaEstado: 'DISPONIBLE',
    },
    {
      numero: 2,
      estado: 'OPERATIVO',
      bicicletaId: 'bici-2',
      bicicletaEstado: 'ALQUILADA',
    },
    {
      numero: 3,
      estado: 'OPERATIVO',
      bicicletaId: 'bici-3',
      bicicletaEstado: 'EN_TRANSITO',
    },
    {
      numero: 4,
      estado: 'OPERATIVO',
      bicicletaId: 'bici-4',
      bicicletaEstado: 'NO_DISPONIBLE',
    },
    {
      numero: 5,
      estado: 'AVERIADO',
      bicicletaId: 'bici-5',
      bicicletaEstado: 'BAJA',
    },
    {
      numero: 6,
      estado: 'OPERATIVO',
      bicicletaId: null,
      bicicletaEstado: null,
    },
    {
      numero: 7,
      estado: 'AVERIADO',
      bicicletaId: null,
      bicicletaEstado: null,
    },
  ],
};

describe('resumirOcupacion', () => {
  it('cuenta todas las bicis ancladas y solo los huecos operativos vacíos', () => {
    expect(resumirOcupacion([ANCLAJES])).toEqual({
      bicicletas: 5,
      huecosLibres: 1,
    });
  });

  it('sin estaciones devuelve todo a cero', () => {
    expect(resumirOcupacion([])).toEqual({
      bicicletas: 0,
      huecosLibres: 0,
    });
  });
});
