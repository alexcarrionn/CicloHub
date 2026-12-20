import { Codigo } from '../dominio/codigo';
import { CodigoActivacion } from '../dominio/codigo-activacion';
import { CodigoActivacionEntity } from './codigo-activacion.entity';
import { CodigoActivacionPersistenciaMapper as Mapper } from './codigo-activacion-persistencia.mapper';

const GESTOR_ID = '3b241101-e2bb-4255-8caf-4136c566a962';

function fila(cambios: Partial<CodigoActivacionEntity> = {}) {
  return Object.assign(new CodigoActivacionEntity(), {
    id: '0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c',
    codigo: 'K7MX2QPA',
    gestorId: GESTOR_ID,
    emitidoEn: new Date('2026-12-14T10:00:00.000Z'),
    caducaEn: new Date('2026-12-21T10:00:00.000Z'),
    usadoEn: null,
    ...cambios,
  });
}

describe('CodigoActivacionPersistenciaMapper', () => {
  it('pasa un código a su fila', () => {
    const codigo = CodigoActivacion.create({
      codigo: Codigo.create('K7MX2QPA').value as Codigo,
      gestorId: GESTOR_ID,
      ahora: new Date('2026-12-14T10:00:00.000Z'),
    });

    expect(Mapper.aPersistencia(codigo)).toEqual(fila({ id: codigo.id.value }));
  });

  it('reconstruye el código con el id de la fila', () => {
    const usadoEn = new Date('2026-12-15T09:30:00.000Z');

    const codigo = Mapper.aDominio(fila({ usadoEn }));

    expect(codigo.id.value).toBe('0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c');
    expect(codigo.codigo.valor).toBe('K7MX2QPA');
    expect(codigo.gestorId).toBe(GESTOR_ID);
    expect(codigo.caducaEn).toEqual(new Date('2026-12-21T10:00:00.000Z'));
    expect(codigo.usadoEn).toBe(usadoEn);
  });

  it('ida y vuelta: la fila que sale es la misma que entró', () => {
    const original = fila();

    expect(Mapper.aPersistencia(Mapper.aDominio(original))).toEqual(original);
  });

  it('falla si la fila tiene un código mal formado', () => {
    expect(() => Mapper.aDominio(fila({ codigo: 'mal' }))).toThrow(
      'Código de activación guardado no válido: mal',
    );
  });
});
