import { UniqueEntityID } from '@app/shared';
import { DatoObligatorioError } from './errores/dato-obligatorio.error';
import { DescripcionNoValidaError } from './errores/descripcion-no-valida.error';
import { EstadoIncidencia } from './estado-incidencia';
import { IncidenciaCreadaEvent } from './eventos/incidencia-creada.event';
import { DatosAveria, DatosEstacionSinHueco, Incidencia } from './incidencia';
import { TipoIncidencia } from './tipo-incidencia';

const ID = UniqueEntityID.create('6f1c2d3e-4b5a-5c6d-8e7f-0a1b2c3d4e5f');
const OCURRIDO_EN = new Date('2026-12-21T10:00:00.000Z');

const AVERIA: DatosAveria = {
  gestorId: 'gestor-1',
  bicicletaId: 'bici-1',
  estacionId: 'estacion-1',
  usuarioId: 'usuario-1',
  descripcion: 'La cadena se sale',
};

function abrir(datos: Partial<DatosAveria> = {}) {
  return Incidencia.abrirPorAveria(ID, { ...AVERIA, ...datos }, OCURRIDO_EN);
}

function abrirValida(): Incidencia {
  const resultado = abrir();
  if (resultado.isLeft()) throw new Error(resultado.value.errorMessage);
  return resultado.value;
}

describe('Incidencia', () => {
  describe('abrirPorAveria', () => {
    it('abre la incidencia en estado ABIERTA con los datos de la avería', () => {
      const incidencia = abrirValida();

      expect(incidencia.id.equals(ID)).toBe(true);
      expect(incidencia.estado).toBe(EstadoIncidencia.ABIERTA);
      expect(incidencia.tipo).toBe(TipoIncidencia.AVERIA);
      expect(incidencia.gestorId).toBe('gestor-1');
      expect(incidencia.bicicletaId).toBe('bici-1');
      expect(incidencia.estacionId).toBe('estacion-1');
      expect(incidencia.usuarioId).toBe('usuario-1');
      expect(incidencia.descripcion).toBe('La cadena se sale');
      expect(incidencia.creadaEn).toEqual(OCURRIDO_EN);
    });

    it('deja pendiente un único IncidenciaCreada y la versión a 0', () => {
      const incidencia = abrirValida();

      expect(incidencia.version).toBe(0);
      expect(incidencia.cambiosPendientes()).toEqual([
        new IncidenciaCreadaEvent(
          ID.value,
          TipoIncidencia.AVERIA,
          'gestor-1',
          'bici-1',
          'estacion-1',
          'usuario-1',
          'La cadena se sale',
          OCURRIDO_EN,
        ),
      ]);
    });

    it('quita los espacios de los extremos', () => {
      const resultado = abrir({
        gestorId: ' gestor-1 ',
        bicicletaId: ' bici-1 ',
        estacionId: ' estacion-1 ',
        usuarioId: ' usuario-1 ',
        descripcion: '  Freno roto  ',
      });

      expect(resultado.isRight()).toBe(true);
      const incidencia = resultado.value as Incidencia;
      expect(incidencia.gestorId).toBe('gestor-1');
      expect(incidencia.bicicletaId).toBe('bici-1');
      expect(incidencia.estacionId).toBe('estacion-1');
      expect(incidencia.usuarioId).toBe('usuario-1');
      expect(incidencia.descripcion).toBe('Freno roto');
      const [evento] = incidencia.cambiosPendientes();
      expect(evento).toEqual(
        new IncidenciaCreadaEvent(
          ID.value,
          TipoIncidencia.AVERIA,
          'gestor-1',
          'bici-1',
          'estacion-1',
          'usuario-1',
          'Freno roto',
          OCURRIDO_EN,
        ),
      );
    });

    it.each(['gestorId', 'bicicletaId', 'estacionId', 'usuarioId'] as const)(
      'falla si falta %s',
      (campo) => {
        const resultado = abrir({ [campo]: '   ' });

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(DatoObligatorioError);
        expect((resultado.value as DatoObligatorioError).campo).toBe(campo);
        expect((resultado.value as DatoObligatorioError).errorMessage).toBe(
          `Falta el dato obligatorio ${campo}`,
        );
      },
    );

    it('falla si la descripción está vacía', () => {
      const resultado = abrir({ descripcion: '   ' });

      expect(resultado.value).toBeInstanceOf(DescripcionNoValidaError);
      expect((resultado.value as DescripcionNoValidaError).errorMessage).toBe(
        'La descripción es obligatoria y tiene como máximo 500 caracteres',
      );
    });

    it('acepta 500 caracteres y rechaza 501 (valores límite)', () => {
      expect(abrir({ descripcion: 'a'.repeat(500) }).isRight()).toBe(true);
      expect(abrir({ descripcion: 'a'.repeat(501) }).value).toBeInstanceOf(
        DescripcionNoValidaError,
      );
    });
  });

  describe('abrirPorEstacionLlena', () => {
    const ESTACION_LLENA: DatosEstacionSinHueco = {
      gestorId: 'gestor-1',
      bicicletaId: 'bici-1',
      estacionId: 'estacion-1',
      usuarioId: 'usuario-1',
    };

    it('abre la incidencia ABIERTA, de tipo ESTACION_LLENA y con la descripción fija', () => {
      const resultado = Incidencia.abrirPorEstacionLlena(
        ID,
        ESTACION_LLENA,
        OCURRIDO_EN,
      );

      expect(resultado.isRight()).toBe(true);
      const incidencia = resultado.value as Incidencia;
      expect(incidencia.estado).toBe(EstadoIncidencia.ABIERTA);
      expect(incidencia.cambiosPendientes()).toEqual([
        new IncidenciaCreadaEvent(
          ID.value,
          TipoIncidencia.ESTACION_LLENA,
          'gestor-1',
          'bici-1',
          'estacion-1',
          'usuario-1',
          'La estación está llena',
          OCURRIDO_EN,
        ),
      ]);
    });

    it.each(['gestorId', 'bicicletaId', 'estacionId', 'usuarioId'] as const)(
      'falla si falta %s',
      (campo) => {
        const resultado = Incidencia.abrirPorEstacionLlena(
          ID,
          { ...ESTACION_LLENA, [campo]: '   ' },
          OCURRIDO_EN,
        );

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(DatoObligatorioError);
        expect((resultado.value as DatoObligatorioError).campo).toBe(campo);
      },
    );
  });

  describe('cambios pendientes', () => {
    it('al marcarlos guardados sube la versión y se vacían', () => {
      const incidencia = abrirValida();

      incidencia.marcarCambiosGuardados();

      expect(incidencia.version).toBe(1);
      expect(incidencia.cambiosPendientes()).toEqual([]);
    });

    it('devuelve una copia: modificarla no cambia la incidencia', () => {
      const incidencia = abrirValida();

      incidencia.cambiosPendientes().pop();

      expect(incidencia.cambiosPendientes()).toHaveLength(1);
    });
  });

  describe('rehidratar', () => {
    it('reproducir el historial da la misma incidencia, sin cambios pendientes', () => {
      const original = abrirValida();

      const rehidratada = Incidencia.rehidratar(
        ID,
        original.cambiosPendientes(),
      );

      expect(rehidratada.equals(original)).toBe(true);
      expect(rehidratada.estado).toBe(EstadoIncidencia.ABIERTA);
      expect(rehidratada.descripcion).toBe(original.descripcion);
      expect(rehidratada.creadaEn).toEqual(original.creadaEn);
      expect(rehidratada.version).toBe(1);
      expect(rehidratada.cambiosPendientes()).toEqual([]);
    });

    it('lanza un error si el historial está vacío', () => {
      expect(() => Incidencia.rehidratar(ID, [])).toThrow(
        `La incidencia ${ID.value} no tiene eventos`,
      );
    });

    it('lanza un error si hay eventos que no sabe aplicar', () => {
      const [creada] = abrirValida().cambiosPendientes();

      expect(() => Incidencia.rehidratar(ID, [creada, creada])).toThrow(
        'tiene eventos que este servicio no sabe aplicar',
      );
    });
  });
});
