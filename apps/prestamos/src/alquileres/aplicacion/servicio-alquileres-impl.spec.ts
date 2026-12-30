import { left, UniqueEntityID } from '@app/shared';
import { Alquiler } from '../dominio/alquiler';
import { BicicletaAlquilable } from '../dominio/bicicleta-alquilable';
import { AlquilerActivoError } from '../dominio/errores/alquiler-activo.error';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { DatosAlquilerNoValidosError } from '../dominio/errores/datos-alquiler-no-validos.error';
import { LimiteUsoDiarioSuperadoError } from '../dominio/errores/limite-uso-diario-superado.error';
import { LimiteUsoSemanalSuperadoError } from '../dominio/errores/limite-uso-semanal-superado.error';
import { EstadoBicicletaAlquilable } from '../dominio/estado-bicicleta-alquilable';
import { BicicletaAlquiladaEvent } from '../dominio/eventos/bicicleta-alquilada.event';
import { LimitesUso } from '../dominio/limites-uso';
import { PeriodoUsoMadrid } from '../dominio/periodo-uso';
import { RepositorioAlquileresEnMemoria } from '../infraestructura/repositorio-alquileres-en-memoria';
import { RepositorioBicicletasAlquilablesEnMemoria } from '../infraestructura/repositorio-bicicletas-alquilables-en-memoria';
import { RepositorioLimitesUsoEnMemoria } from '../infraestructura/repositorio-limites-uso-en-memoria';
import { TransaccionAlquileresEnMemoria } from '../infraestructura/transaccion-alquileres-en-memoria';
import { ServicioAlquileres } from './servicio-alquileres';
import { ServicioAlquileresImpl } from './servicio-alquileres-impl';

const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const OTRA_BICICLETA_ID = 'd67b5291-76bb-43fd-8a56-6fe32efd1649';
const USUARIO_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const OTRO_USUARIO_ID = '7f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const AHORA = new Date('2026-12-22T11:05:00.000Z');

function bicicletaEn(estado: EstadoBicicletaAlquilable): BicicletaAlquilable {
  return BicicletaAlquilable.reconstruir(
    { gestorId: GESTOR_ID, estado },
    // En estas pruebas se usa el UUID de bicicleta como id estable.
    UniqueEntityID.create(BICICLETA_ID),
  );
}

function alquilerFinalizado({
  inicio,
  minutos,
  gestorId = GESTOR_ID,
  usuarioId = USUARIO_ID,
}: {
  inicio: string;
  minutos: number;
  gestorId?: string;
  usuarioId?: string;
}): Alquiler {
  const fechaInicio = new Date(inicio);
  return Alquiler.reconstruir(
    {
      bicicletaId: BICICLETA_ID,
      usuarioId,
      gestorId,
      inicio: fechaInicio,
      fin: new Date(fechaInicio.getTime() + minutos * 60_000),
      estacionFinId: null,
      minutosExtra: 0,
    },
    // El id del alquiler no se usa para la consulta de consumo.
    UniqueEntityID.create(),
  );
}

describe('ServicioAlquileresImpl (caminos, condiciones y límites)', () => {
  let alquileres: RepositorioAlquileresEnMemoria;
  let bicicletas: RepositorioBicicletasAlquilablesEnMemoria;
  let limitesUso: RepositorioLimitesUsoEnMemoria;
  let servicio: ServicioAlquileres;
  let transaccion: TransaccionAlquileresEnMemoria;

  const solicitud = {
    bicicletaId: BICICLETA_ID,
    usuarioId: USUARIO_ID,
    gestorId: GESTOR_ID,
  };

  async function configurarLimites(
    limiteDiarioMinutos: number | null,
    limiteSemanalMinutos: number | null,
  ): Promise<void> {
    const resultado = LimitesUso.create({
      limiteDiarioMinutos,
      limiteSemanalMinutos,
    });
    if (resultado.isLeft()) {
      throw new Error('Los límites de la prueba deben ser válidos');
    }
    await limitesUso.guardar(GESTOR_ID, resultado.value);
  }

  async function guardarUso(inicio: string, minutos: number): Promise<void> {
    await alquileres.guardar(alquilerFinalizado({ inicio, minutos }));
  }

  beforeEach(async () => {
    alquileres = new RepositorioAlquileresEnMemoria();
    bicicletas = new RepositorioBicicletasAlquilablesEnMemoria();
    limitesUso = new RepositorioLimitesUsoEnMemoria();
    await bicicletas.guardar(bicicletaEn(EstadoBicicletaAlquilable.DISPONIBLE));
    transaccion = new TransaccionAlquileresEnMemoria({
      alquileres,
      bicicletas,
      limitesUso,
    });
    servicio = new ServicioAlquileresImpl(transaccion, {
      ahora: () => new Date(AHORA.getTime()),
    });
  });

  afterEach(() => {
    jest.resetAllMocks();
    jest.restoreAllMocks();
  });

  it('inicia un alquiler DISPONIBLE, lo guarda y registra el evento de dominio', async () => {
    const resultado = await servicio.alquilar(solicitud);

    expect(resultado.isRight()).toBe(true);
    const alquiler = resultado.value as Alquiler;
    expect(alquiler.bicicletaId).toBe(BICICLETA_ID);
    expect(alquiler.usuarioId).toBe(USUARIO_ID);
    expect(alquiler.gestorId).toBe(GESTOR_ID);
    expect(alquiler.inicio).toEqual(AHORA);
    expect(alquiler.fin).toBeNull();
    expect(alquileres.todas()).toEqual([alquiler]);
    expect(alquiler.pullDomainEvents()).toEqual([]);
    expect(transaccion.outbox.eventos).toEqual([
      new BicicletaAlquiladaEvent(
        alquiler.id.value,
        BICICLETA_ID,
        USUARIO_ID,
        GESTOR_ID,
        AHORA,
      ),
    ]);
  });

  it('devuelve 404 de dominio si la bicicleta no existe o es de otro gestor', async () => {
    const resultado = await servicio.alquilar({
      ...solicitud,
      gestorId: OTRO_GESTOR_ID,
    });

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(BicicletaNoEncontradaError);
    expect(alquileres.todas()).toEqual([]);
  });

  it.each([
    EstadoBicicletaAlquilable.ALQUILADA,
    EstadoBicicletaAlquilable.NO_DISPONIBLE,
    EstadoBicicletaAlquilable.EN_TRANSITO,
    EstadoBicicletaAlquilable.BAJA,
  ])(
    'rechaza la bicicleta en estado %s sin crear alquiler ni evento',
    async (estado) => {
      await bicicletas.guardar(bicicletaEn(estado));

      const resultado = await servicio.alquilar(solicitud);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(BicicletaNoDisponibleError);
      expect(alquileres.todas()).toEqual([]);
    },
  );

  describe('otro alquiler activo (E3-69)', () => {
    async function guardarActivo(usuarioId: string): Promise<Alquiler> {
      const activo = Alquiler.iniciar({
        bicicletaId: OTRA_BICICLETA_ID,
        usuarioId,
        gestorId: GESTOR_ID,
        inicio: AHORA,
      }).value as Alquiler;
      await alquileres.guardar(activo);
      return activo;
    }

    it('rechaza alquilar si el usuario tiene una bici sin devolver', async () => {
      const activo = await guardarActivo(USUARIO_ID);

      const resultado = await servicio.alquilar(solicitud);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(AlquilerActivoError);
      expect(alquileres.todas()).toEqual([activo]);
      expect(transaccion.outbox.eventos).toEqual([]);
    });

    it('deja alquilar si el alquiler activo es de otro usuario', async () => {
      await guardarActivo(OTRO_USUARIO_ID);

      const resultado = await servicio.alquilar(solicitud);

      expect(resultado.isRight()).toBe(true);
      expect(alquileres.todas()).toHaveLength(2);
    });
  });

  it('rechaza el siguiente alquiler al alcanzar el límite diario exacto', async () => {
    await configurarLimites(60, 180);
    await guardarUso('2026-12-22T10:00:00.000Z', 60);

    const resultado = await servicio.alquilar(solicitud);

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(LimiteUsoDiarioSuperadoError);
    expect(alquileres.todas()).toHaveLength(1);
  });

  it('permite iniciar mientras el consumo diario esté un minuto bajo el límite', async () => {
    await configurarLimites(60, 180);
    await guardarUso('2026-12-22T10:00:00.000Z', 59);

    const resultado = await servicio.alquilar(solicitud);

    expect(resultado.isRight()).toBe(true);
    expect(alquileres.todas()).toHaveLength(2);
  });

  it('un límite diario de cero impide iniciar alquileres incluso sin consumo previo', async () => {
    await configurarLimites(0, null);

    const resultado = await servicio.alquilar(solicitud);

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(LimiteUsoDiarioSuperadoError);
    expect(alquileres.todas()).toEqual([]);
  });

  it('rechaza el alquiler al alcanzar el límite semanal aunque el diario no se haya agotado', async () => {
    await configurarLimites(240, 180);
    await guardarUso('2026-12-21T07:00:00.000Z', 180);

    const resultado = await servicio.alquilar(solicitud);

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(LimiteUsoSemanalSuperadoError);
    expect(alquileres.todas()).toHaveLength(1);
  });

  it('cuenta el alquiler en el día en que empezó, aunque su fin cruce medianoche', async () => {
    await configurarLimites(60, 180);
    await guardarUso('2026-12-21T22:30:00.000Z', 60);

    const resultado = await servicio.alquilar(solicitud);

    expect(resultado.isRight()).toBe(true);
  });

  it('no cuenta el uso de otro usuario o de otro gestor', async () => {
    await configurarLimites(60, 180);
    await alquileres.guardar(
      alquilerFinalizado({
        inicio: '2026-12-22T10:00:00.000Z',
        minutos: 60,
        usuarioId: OTRO_USUARIO_ID,
      }),
    );
    await alquileres.guardar(
      alquilerFinalizado({
        inicio: '2026-12-22T10:00:00.000Z',
        minutos: 60,
        gestorId: OTRO_GESTOR_ID,
      }),
    );

    const resultado = await servicio.alquilar(solicitud);

    expect(resultado.isRight()).toBe(true);
  });

  it('trata límites ausentes como ilimitados hasta recibir su evento de configuración', async () => {
    await guardarUso('2026-12-22T10:00:00.000Z', 120);

    const resultado = await servicio.alquilar(solicitud);

    expect(resultado.isRight()).toBe(true);
  });

  it('consulta el uso desde el lunes de Madrid hasta el lunes siguiente', async () => {
    const buscar = jest.spyOn(alquileres, 'findFinalizadosDeUsuarioEnPeriodo');

    await servicio.alquilar(solicitud);

    const periodoEsperado = PeriodoUsoMadrid.semanal(AHORA);
    expect(buscar).toHaveBeenCalledWith({
      gestorId: GESTOR_ID,
      usuarioId: USUARIO_ID,
      desde: periodoEsperado.desde,
      hasta: periodoEsperado.hasta,
    });
  });

  it('propaga errores de negocio del agregado sin persistir', async () => {
    jest
      .spyOn(Alquiler, 'iniciar')
      .mockReturnValue(left(DatosAlquilerNoValidosError.create()));

    const resultado = await servicio.alquilar(solicitud);

    expect(resultado.isLeft()).toBe(true);
    expect(alquileres.todas()).toEqual([]);
  });
});
