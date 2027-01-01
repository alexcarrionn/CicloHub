import { Test } from '@nestjs/testing';
import { UniqueEntityID } from '@app/shared';
import { Reloj } from '../../codigos-activacion/dominio/reloj';
import { GestorNoEncontradoError } from '../dominio/errores/gestor-no-encontrado.error';
import { LimitesUsoNoValidosError } from '../dominio/errores/limites-uso-no-validos.error';
import { LimitesGestorCambiadosEvent } from '../dominio/eventos/limites-gestor-cambiados.event';
import { Gestor } from '../dominio/gestor';
import { LimitesUso } from '../dominio/limites-uso';
import { Plan } from '../dominio/plan';
import { RepositorioGestores } from '../dominio/repositorio-gestores';
import { RepositorioSolicitudesAlta } from '../dominio/repositorio-solicitudes-alta';
import { RegistroOutboxEnMemoria } from '../infraestructura/registro-outbox-en-memoria';
import { RepositorioGestoresEnMemoria } from '../infraestructura/repositorio-gestores-en-memoria';
import { RepositorioSolicitudesAltaEnMemoria } from '../infraestructura/repositorio-solicitudes-alta-en-memoria';
import { TransaccionEnMemoria } from '../infraestructura/transaccion-en-memoria';
import { RepositorioUsuariosEnMemoria } from '../../autenticacion/infraestructura/repositorio-usuarios-en-memoria';
import { ServicioLimitesUso } from './servicio-limites-uso';
import { ServicioLimitesUsoImpl } from './servicio-limites-uso-impl';
import { Transaccion } from './transaccion';

const AHORA = new Date('2026-12-21T10:00:00Z');
const GESTOR_ID = '0b5d8a3e-7c41-4f2a-9e6b-1d2c3b4a5f60';
const ID_INEXISTENTE = '3b241101-e2bb-4255-8caf-4136c566a962';

describe('ServicioLimitesUsoImpl', () => {
  let gestores: RepositorioGestoresEnMemoria;
  let outbox: RegistroOutboxEnMemoria;
  let servicio: ServicioLimitesUso;

  beforeEach(async () => {
    gestores = new RepositorioGestoresEnMemoria();
    outbox = new RegistroOutboxEnMemoria();
    const solicitudes = new RepositorioSolicitudesAltaEnMemoria();
    const usuarios = new RepositorioUsuariosEnMemoria();

    const modulo = await Test.createTestingModule({
      providers: [
        { provide: ServicioLimitesUso, useClass: ServicioLimitesUsoImpl },
        { provide: RepositorioGestores, useValue: gestores },
        { provide: RepositorioSolicitudesAlta, useValue: solicitudes },
        {
          provide: Transaccion,
          useValue: new TransaccionEnMemoria({
            solicitudes,
            gestores,
            usuarios,
            outbox,
          }),
        },
        { provide: Reloj, useValue: { ahora: () => AHORA } },
      ],
    }).compile();

    servicio = modulo.get(ServicioLimitesUso);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  async function guardarGestor(
    limiteDiarioMinutos: number | null = null,
    limiteSemanalMinutos: number | null = null,
  ): Promise<Gestor> {
    const gestor = Gestor.create(
      {
        organizacion: 'Ayuntamiento de Murcia',
        plan: Plan.create('BASICO').value as Plan,
        limitesUso: LimitesUso.create({
          limiteDiarioMinutos,
          limiteSemanalMinutos,
        }).value as LimitesUso,
      },
      UniqueEntityID.create(GESTOR_ID),
    );
    await gestores.save(gestor);
    return gestor;
  }

  describe('consultar', () => {
    it('devuelve los límites de un gestor existente', async () => {
      await guardarGestor(90, 480);

      const resultado = await servicio.consultar(GESTOR_ID);

      expect(resultado.isRight()).toBe(true);
      expect((resultado.value as LimitesUso).limiteDiarioMinutos).toBe(90);
      expect((resultado.value as LimitesUso).limiteSemanalMinutos).toBe(480);
    });

    it('devuelve GestorNoEncontradoError si el gestor no existe', async () => {
      const resultado = await servicio.consultar(ID_INEXISTENTE);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(GestorNoEncontradoError);
    });
  });

  describe('cambiar', () => {
    it('cambia ambos límites, guarda en repositorio y emite LimitesGestorCambiadosEvent', async () => {
      await guardarGestor();

      const resultado = await servicio.cambiar(GESTOR_ID, {
        limiteDiarioMinutos: 120,
        limiteSemanalMinutos: 600,
      });

      expect(resultado.isRight()).toBe(true);
      expect((resultado.value as LimitesUso).limiteDiarioMinutos).toBe(120);
      expect((resultado.value as LimitesUso).limiteSemanalMinutos).toBe(600);
      const guardado = await gestores.findById(GESTOR_ID);
      expect(guardado?.limitesUso.limiteDiarioMinutos).toBe(120);
      expect(guardado?.limitesUso.limiteSemanalMinutos).toBe(600);
      expect(outbox.eventos).toEqual([
        new LimitesGestorCambiadosEvent(GESTOR_ID, null, 120, null, 600, AHORA),
      ]);
    });

    it('cambia solo el límite diario conservando el semanal', async () => {
      await guardarGestor(120, 600);

      const resultado = await servicio.cambiar(GESTOR_ID, {
        limiteDiarioMinutos: 60,
      });

      expect(resultado.isRight()).toBe(true);
      expect((resultado.value as LimitesUso).limiteDiarioMinutos).toBe(60);
      expect((resultado.value as LimitesUso).limiteSemanalMinutos).toBe(600);
      expect(outbox.eventos).toEqual([
        new LimitesGestorCambiadosEvent(GESTOR_ID, 120, 60, 600, 600, AHORA),
      ]);
    });

    it('cambia solo el límite semanal conservando el diario', async () => {
      await guardarGestor(60, 600);

      const resultado = await servicio.cambiar(GESTOR_ID, {
        limiteSemanalMinutos: 300,
      });

      expect(resultado.isRight()).toBe(true);
      expect((resultado.value as LimitesUso).limiteDiarioMinutos).toBe(60);
      expect((resultado.value as LimitesUso).limiteSemanalMinutos).toBe(300);
      expect(outbox.eventos).toEqual([
        new LimitesGestorCambiadosEvent(GESTOR_ID, 60, 60, 600, 300, AHORA),
      ]);
    });

    it('permite cambiar límites a 0 y luego quitarlos pasando a null', async () => {
      await guardarGestor(120, 600);

      const aCero = await servicio.cambiar(GESTOR_ID, {
        limiteDiarioMinutos: 0,
        limiteSemanalMinutos: 0,
      });
      expect(aCero.isRight()).toBe(true);
      expect((aCero.value as LimitesUso).limiteDiarioMinutos).toBe(0);
      expect((aCero.value as LimitesUso).limiteSemanalMinutos).toBe(0);

      const aNull = await servicio.cambiar(GESTOR_ID, {
        limiteDiarioMinutos: null,
        limiteSemanalMinutos: null,
      });
      expect(aNull.isRight()).toBe(true);
      expect((aNull.value as LimitesUso).limiteDiarioMinutos).toBeNull();
      expect((aNull.value as LimitesUso).limiteSemanalMinutos).toBeNull();
      expect(outbox.eventos).toHaveLength(2);
    });

    it('devuelve LimitesUsoNoValidosError sin campo si el cuerpo está vacío y no toca repositorio ni outbox', async () => {
      await guardarGestor(120, 600);
      const espiaSave = jest.spyOn(gestores, 'save');

      const resultado = await servicio.cambiar(GESTOR_ID, {});

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(LimitesUsoNoValidosError);
      expect(
        (resultado.value as LimitesUsoNoValidosError).campo,
      ).toBeUndefined();
      expect(espiaSave).not.toHaveBeenCalled();
      expect(outbox.eventos).toHaveLength(0);
    });

    it('devuelve GestorNoEncontradoError si el gestor no existe y no emite eventos', async () => {
      const resultado = await servicio.cambiar(ID_INEXISTENTE, {
        limiteDiarioMinutos: 60,
      });

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(GestorNoEncontradoError);
      expect(outbox.eventos).toHaveLength(0);
    });

    it('devuelve LimitesUsoNoValidosError si el valor es inválido sin guardar ni emitir evento', async () => {
      await guardarGestor(120, 600);
      const espiaSave = jest.spyOn(gestores, 'save');

      const resultado = await servicio.cambiar(GESTOR_ID, {
        limiteDiarioMinutos: -5,
      });

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(LimitesUsoNoValidosError);
      expect((resultado.value as LimitesUsoNoValidosError).campo).toBe(
        'limiteDiarioMinutos',
      );
      expect(espiaSave).not.toHaveBeenCalled();
      expect(outbox.eventos).toHaveLength(0);
      const guardado = await gestores.findById(GESTOR_ID);
      expect(guardado?.limitesUso.limiteDiarioMinutos).toBe(120);
    });

    it('devuelve right sin guardar ni emitir evento si no hay cambio real', async () => {
      await guardarGestor(120, 600);
      const espiaSave = jest.spyOn(gestores, 'save');

      const resultado = await servicio.cambiar(GESTOR_ID, {
        limiteDiarioMinutos: 120,
      });

      expect(resultado.isRight()).toBe(true);
      expect((resultado.value as LimitesUso).limiteDiarioMinutos).toBe(120);
      expect((resultado.value as LimitesUso).limiteSemanalMinutos).toBe(600);
      expect(espiaSave).not.toHaveBeenCalled();
      expect(outbox.eventos).toHaveLength(0);
    });
  });
});
