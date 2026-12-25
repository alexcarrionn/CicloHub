import { UniqueEntityID } from '@app/shared';
import { BicicletaAlquilable } from '../dominio/bicicleta-alquilable';
import { BicicletaProyeccionNoEncontradaError } from '../dominio/errores/bicicleta-proyeccion-no-encontrada.error';
import { EstadoBicicletaAlquilable } from '../dominio/estado-bicicleta-alquilable';
import { LimitesUso } from '../dominio/limites-uso';
import { RepositorioAlquileresEnMemoria } from '../infraestructura/repositorio-alquileres-en-memoria';
import { RepositorioBicicletasAlquilablesEnMemoria } from '../infraestructura/repositorio-bicicletas-alquilables-en-memoria';
import { RepositorioLimitesUsoEnMemoria } from '../infraestructura/repositorio-limites-uso-en-memoria';
import { TransaccionAlquileresEnMemoria } from '../infraestructura/transaccion-alquileres-en-memoria';
import { ServicioProyeccionesAlquileres } from './servicio-proyecciones-alquileres';
import { ServicioProyeccionesAlquileresImpl } from './servicio-proyecciones-alquileres-impl';

const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const EVENTO_ID = '738d85c8-e1bc-4b6c-9d97-a1599858d04a';
const ESTADO_ID = '948d85c8-e1bc-4b6c-9d97-a1599858d04a';
const GESTOR_EVENTO_ID = 'a58d85c8-e1bc-4b6c-9d97-a1599858d04a';
const LIMITES_EVENTO_ID = 'b68d85c8-e1bc-4b6c-9d97-a1599858d04a';

describe('ServicioProyeccionesAlquileresImpl (idempotencia y aislamiento)', () => {
  let bicicletas: RepositorioBicicletasAlquilablesEnMemoria;
  let limitesUso: RepositorioLimitesUsoEnMemoria;
  let transaccion: TransaccionAlquileresEnMemoria;
  let servicio: ServicioProyeccionesAlquileres;

  async function configurarLimites(
    diario: number | null,
    semanal: number | null,
  ): Promise<void> {
    const resultado = LimitesUso.create({
      limiteDiarioMinutos: diario,
      limiteSemanalMinutos: semanal,
    });
    if (resultado.isLeft()) {
      throw new Error('Los límites preparados para la prueba son inválidos');
    }
    await limitesUso.guardar(GESTOR_ID, resultado.value);
  }

  beforeEach(() => {
    bicicletas = new RepositorioBicicletasAlquilablesEnMemoria();
    limitesUso = new RepositorioLimitesUsoEnMemoria();
    transaccion = new TransaccionAlquileresEnMemoria({
      alquileres: new RepositorioAlquileresEnMemoria(),
      bicicletas,
      limitesUso,
    });
    servicio = new ServicioProyeccionesAlquileresImpl(transaccion);
  });

  afterEach(() => {
    jest.resetAllMocks();
    jest.restoreAllMocks();
  });

  it('proyecta una bicicleta nueva DISPONIBLE y registra el id del evento', async () => {
    const evento = {
      idEvento: EVENTO_ID,
      tipo: 'BicicletaDadaDeAlta',
      bicicletaId: BICICLETA_ID,
      gestorId: GESTOR_ID,
    };

    const resultado = await servicio.registrarBicicletaDadaDeAlta(evento);

    expect(resultado).toBe('PROCESADO');
    const bicicleta = await bicicletas.findByIdDeGestorParaModificar(
      BICICLETA_ID,
      GESTOR_ID,
    );
    expect(bicicleta?.estado).toBe(EstadoBicicletaAlquilable.DISPONIBLE);
    expect(transaccion.eventosProcesados.cantidad).toBe(1);
  });

  it('ignora el mismo evento de alta sin duplicar ni reemplazar la proyección', async () => {
    const evento = {
      idEvento: EVENTO_ID,
      tipo: 'BicicletaDadaDeAlta',
      bicicletaId: BICICLETA_ID,
      gestorId: GESTOR_ID,
    };
    await servicio.registrarBicicletaDadaDeAlta(evento);
    const bicicleta = await bicicletas.findByIdDeGestorParaModificar(
      BICICLETA_ID,
      GESTOR_ID,
    );
    bicicleta?.cambiarEstado(EstadoBicicletaAlquilable.ALQUILADA);

    const resultado = await servicio.registrarBicicletaDadaDeAlta(evento);

    expect(resultado).toBe('REPETIDO');
    expect(
      (await bicicletas.findByIdDeGestorParaModificar(BICICLETA_ID, GESTOR_ID))
        ?.estado,
    ).toBe(EstadoBicicletaAlquilable.ALQUILADA);
    expect(transaccion.eventosProcesados.cantidad).toBe(1);
  });

  it('aplica el estado recibido a la bicicleta del mismo gestor', async () => {
    await bicicletas.crearSiNoExiste(
      BicicletaAlquilable.reconstruir(
        {
          gestorId: GESTOR_ID,
          estado: EstadoBicicletaAlquilable.DISPONIBLE,
        },
        UniqueEntityID.create(BICICLETA_ID),
      ),
    );

    const resultado = await servicio.cambiarEstadoBicicleta({
      idEvento: ESTADO_ID,
      tipo: 'EstadoBicicletaCambiado',
      bicicletaId: BICICLETA_ID,
      gestorId: GESTOR_ID,
      estadoNuevo: EstadoBicicletaAlquilable.ALQUILADA,
    });

    expect(resultado.value).toBe('PROCESADO');
    expect(
      (await bicicletas.findByIdDeGestorParaModificar(BICICLETA_ID, GESTOR_ID))
        ?.estado,
    ).toBe(EstadoBicicletaAlquilable.ALQUILADA);
  });

  it('no marca como procesado un cambio cuyo gestor no posee la bicicleta', async () => {
    await bicicletas.crearSiNoExiste(
      BicicletaAlquilable.reconstruir(
        {
          gestorId: GESTOR_ID,
          estado: EstadoBicicletaAlquilable.DISPONIBLE,
        },
        UniqueEntityID.create(BICICLETA_ID),
      ),
    );

    const resultado = await servicio.cambiarEstadoBicicleta({
      idEvento: ESTADO_ID,
      tipo: 'EstadoBicicletaCambiado',
      bicicletaId: BICICLETA_ID,
      gestorId: '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10',
      estadoNuevo: EstadoBicicletaAlquilable.ALQUILADA,
    });

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(
      BicicletaProyeccionNoEncontradaError,
    );
    expect(transaccion.eventosProcesados.cantidad).toBe(0);
  });

  it('un gestor autorizado recibe límites ilimitados sin reemplazar límites ya configurados', async () => {
    await configurarLimites(60, 180);

    const resultado = await servicio.registrarGestorAutorizado({
      idEvento: GESTOR_EVENTO_ID,
      tipo: 'GestorAutorizado',
      gestorId: GESTOR_ID,
    });

    expect(resultado).toBe('PROCESADO');
    expect(await limitesUso.findByGestor(GESTOR_ID)).toMatchObject({
      limiteDiarioMinutos: 60,
      limiteSemanalMinutos: 180,
    });
  });

  it('actualiza los límites y deduplica cambios repetidos', async () => {
    const evento = {
      idEvento: LIMITES_EVENTO_ID,
      tipo: 'LimitesGestorCambiados',
      gestorId: GESTOR_ID,
      limites: LimitesUso.create({
        limiteDiarioMinutos: 60,
        limiteSemanalMinutos: null,
      }).value as LimitesUso,
    };

    const resultado = await servicio.cambiarLimitesGestor(evento);
    const repetido = await servicio.cambiarLimitesGestor({
      ...evento,
      limites: LimitesUso.create({
        limiteDiarioMinutos: 1,
        limiteSemanalMinutos: 2,
      }).value as LimitesUso,
    });

    expect(resultado).toBe('PROCESADO');
    expect(repetido).toBe('REPETIDO');
    expect(await limitesUso.findByGestor(GESTOR_ID)).toMatchObject({
      limiteDiarioMinutos: 60,
      limiteSemanalMinutos: null,
    });
    expect(transaccion.eventosProcesados.cantidad).toBe(1);
  });
});
