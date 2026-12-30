import { Codigo } from '../dominio/codigo';
import { CodigoActivacion } from '../dominio/codigo-activacion';
import { EstadoCodigoActivacion } from '../dominio/estado-codigo-activacion';
import { CodigoActivacionMapper } from './codigo-activacion.mapper';

const EMITIDO = new Date('2026-12-14T10:00:00.000Z');
const USADO = new Date('2026-12-15T09:30:00.000Z');

function nuevoCodigo(): CodigoActivacion {
  return CodigoActivacion.create({
    codigo: Codigo.create('K7MX2QPA').value as Codigo,
    gestorId: '3b241101-e2bb-4255-8caf-4136c566a962',
    ahora: EMITIDO,
  });
}

// Caja blanca: las dos ramas de `usadoEn?.toISOString() ?? null`.
describe('CodigoActivacionMapper.aDto', () => {
  it('un código sin usar sale con las fechas en ISO y usadoEn a null', () => {
    const codigoActivacion = nuevoCodigo();

    const dto = CodigoActivacionMapper.aDto({
      codigoActivacion,
      estado: EstadoCodigoActivacion.EMITIDO,
    });

    expect(dto).toEqual({
      id: codigoActivacion.id.value,
      codigo: 'K7MX2QPA',
      estado: EstadoCodigoActivacion.EMITIDO,
      emitidoEn: '2026-12-14T10:00:00.000Z',
      caducaEn: codigoActivacion.caducaEn.toISOString(),
      usadoEn: null,
    });
  });

  it('un código usado lleva la fecha de uso en ISO', () => {
    const codigoActivacion = nuevoCodigo();
    codigoActivacion.usar(USADO);

    const dto = CodigoActivacionMapper.aDto({
      codigoActivacion,
      estado: EstadoCodigoActivacion.USADO,
    });

    expect(dto.usadoEn).toBe('2026-12-15T09:30:00.000Z');
    expect(dto.estado).toBe(EstadoCodigoActivacion.USADO);
  });

  it('no expone el gestor al que pertenece el código', () => {
    const dto = CodigoActivacionMapper.aDto({
      codigoActivacion: nuevoCodigo(),
      estado: EstadoCodigoActivacion.EMITIDO,
    });

    expect(dto).not.toHaveProperty('gestorId');
  });
});
