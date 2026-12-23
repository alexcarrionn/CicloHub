import { Codigo } from './codigo';
import { CodigoActivacion, DIAS_VIGENCIA_CODIGO } from './codigo-activacion';
import { CodigoActivacionCaducadoError } from './errores/codigo-activacion-caducado.error';
import { CodigoActivacionYaUsadoError } from './errores/codigo-activacion-ya-usado.error';
import { EstadoCodigoActivacion } from './estado-codigo-activacion';

const GESTOR_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const EMITIDO_EN = new Date('2026-12-14T10:00:00.000Z');
const CADUCA_EN = new Date('2026-12-21T10:00:00.000Z');
const UN_MS = 1;

function nuevoCodigo(): CodigoActivacion {
  return CodigoActivacion.create({
    codigo: Codigo.create('K7MX2QPA').value as Codigo,
    gestorId: GESTOR_ID,
    ahora: EMITIDO_EN,
  });
}

function despues(fecha: Date, ms: number): Date {
  return new Date(fecha.getTime() + ms);
}

describe('CodigoActivacion', () => {
  describe('create', () => {
    it('guarda el gestor que lo generó y cuándo (trazabilidad)', () => {
      const codigo = nuevoCodigo();

      expect(codigo.gestorId).toBe(GESTOR_ID);
      expect(codigo.emitidoEn).toEqual(EMITIDO_EN);
      expect(codigo.usadoEn).toBeNull();
    });

    it(`caduca ${DIAS_VIGENCIA_CODIGO} días después de generarse`, () => {
      const codigo = nuevoCodigo();

      expect(codigo.caducaEn).toEqual(CADUCA_EN);
    });

    it('cada código tiene su propio identificador', () => {
      expect(nuevoCodigo().id.equals(nuevoCodigo().id)).toBe(false);
    });
  });

  // Caja negra: valores límite de la caducidad.
  describe('estado', () => {
    it.each([
      ['recién generado', EMITIDO_EN, EstadoCodigoActivacion.EMITIDO],
      [
        'un milisegundo antes de caducar',
        despues(CADUCA_EN, -UN_MS),
        EstadoCodigoActivacion.EMITIDO,
      ],
      ['justo al caducar', CADUCA_EN, EstadoCodigoActivacion.CADUCADO],
      [
        'un milisegundo después de caducar',
        despues(CADUCA_EN, UN_MS),
        EstadoCodigoActivacion.CADUCADO,
      ],
    ])('está %s', (_caso, ahora, esperado) => {
      const codigo = nuevoCodigo();

      expect(codigo.estado(ahora)).toBe(esperado);
      expect(codigo.estaVigente(ahora)).toBe(
        esperado === EstadoCodigoActivacion.EMITIDO,
      );
    });

    it('un código usado sigue USADO aunque haya pasado su caducidad', () => {
      const codigo = nuevoCodigo();
      codigo.usar(EMITIDO_EN);

      expect(codigo.estado(despues(CADUCA_EN, UN_MS))).toBe(
        EstadoCodigoActivacion.USADO,
      );
    });
  });

  // Caja blanca: caminos básicos de comprobarUso() (complejidad ciclomática 3).
  // A diferencia de usar(), nunca marca el código.
  describe('comprobarUso', () => {
    it('camino 1: un código vigente se puede usar y sigue sin usar', () => {
      const codigo = nuevoCodigo();

      const resultado = codigo.comprobarUso(despues(EMITIDO_EN, 1000));

      expect(resultado.isRight()).toBe(true);
      expect(codigo.usadoEn).toBeNull();
    });

    it('camino 2: un código usado no se puede volver a usar', () => {
      const codigo = nuevoCodigo();
      codigo.usar(EMITIDO_EN);

      const resultado = codigo.comprobarUso(EMITIDO_EN);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CodigoActivacionYaUsadoError);
    });

    it('camino 3: un código caducado no se puede usar', () => {
      const codigo = nuevoCodigo();

      const resultado = codigo.comprobarUso(CADUCA_EN);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CodigoActivacionCaducadoError);
    });
  });

  // Caja blanca: usar() tiene una decisión (complejidad ciclomática 2), pero se
  // mantienen los dos errores para comprobar que los devuelve tal cual.
  describe('usar', () => {
    it('camino 1: un código vigente se marca como usado', () => {
      const codigo = nuevoCodigo();
      const ahora = despues(EMITIDO_EN, 1000);

      const resultado = codigo.usar(ahora);

      expect(resultado.isRight()).toBe(true);
      expect(codigo.usadoEn).toEqual(ahora);
      expect(codigo.estado(ahora)).toBe(EstadoCodigoActivacion.USADO);
    });

    it('camino 2: no se puede usar dos veces', () => {
      const codigo = nuevoCodigo();
      codigo.usar(EMITIDO_EN);

      const resultado = codigo.usar(EMITIDO_EN);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CodigoActivacionYaUsadoError);
    });

    it('camino 3: no se puede usar caducado', () => {
      const codigo = nuevoCodigo();

      const resultado = codigo.usar(CADUCA_EN);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CodigoActivacionCaducadoError);
      expect(codigo.usadoEn).toBeNull();
    });
  });
});
