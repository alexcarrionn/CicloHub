import type { ActividadTransportista } from '../../src/informes/dominio/actividad-transportista';
import type { Traslado } from '../../src/informes/dominio/traslado';
import type { TransportistaEnSesion } from '../../src/sesion/transportista-en-sesion';

/** Datos ficticios compartidos por las pruebas del informe. */
export const TRANSPORTISTA: TransportistaEnSesion = {
  id: 'transportista-1',
  nombre: 'Lucía Pérez',
};

export const FECHA_INFORME = new Date('2026-12-21T10:00:00Z');

export function traslado(fechaIso: string, bicicletaId = 'bici-1'): Traslado {
  return {
    bicicletaId,
    estacionOrigenId: 'estacion-origen',
    estacionDestinoId: 'estacion-destino',
    fecha: new Date(fechaIso),
  };
}

export const ACTIVIDAD_CON_DATOS: ActividadTransportista = {
  estacionesInscritas: ['estacion-norte', 'estacion-sur'],
  bicisEnTransito: ['bici-9'],
  traslados: [
    traslado('2026-10-03T10:00:00Z'),
    traslado('2026-12-01T10:00:00Z'),
    traslado('2026-12-05T10:00:00Z'),
  ],
};

export const ACTIVIDAD_VACIA: ActividadTransportista = {
  estacionesInscritas: [],
  bicisEnTransito: [],
  traslados: [],
};
