import { Capacidad } from '../dominio/capacidad';
import { Estacion } from '../dominio/estacion';
import { Ubicacion } from '../dominio/ubicacion';
import { ConsultaEstacionesCercanas } from './consulta-estaciones-cercanas';
import { ServicioEstaciones } from './servicio-estaciones';
import { ServicioResumenEstacionesImpl } from './servicio-resumen-estaciones-impl';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';

function estacion(capacidad = 2): Estacion {
  const ubicacion = Ubicacion.create({
    nombre: 'Calle Mayor',
    codigoPostal: '30001',
    latitud: 37.98,
    longitud: -1.13,
  });
  const capacidadValidada = Capacidad.create(capacidad);
  if (ubicacion.isLeft() || capacidadValidada.isLeft()) {
    throw new Error('Los datos de la estación de prueba deben ser válidos');
  }
  const resultado = Estacion.darDeAlta(
    {
      gestorId: GESTOR_ID,
      ubicacion: ubicacion.value,
      capacidad: capacidadValidada.value,
    },
    [],
  );
  if (resultado.isLeft()) {
    throw new Error('No se pudo crear la estación de prueba');
  }
  return resultado.value;
}

describe('ServicioResumenEstacionesImpl', () => {
  const listarEstaciones = jest.fn();
  const contarBicicletasDisponibles = jest.fn();
  const servicio = new ServicioResumenEstacionesImpl(
    { listar: listarEstaciones } as unknown as ServicioEstaciones,
    {
      contarBicicletasDisponibles,
    } as unknown as ConsultaEstacionesCercanas,
  );

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('combina huecos operativos libres y bicis DISPONIBLES por gestor', async () => {
    const estacionConHueco = estacion();
    estacionConHueco.anclarBicicleta('bici-disponible');
    listarEstaciones.mockResolvedValue([estacionConHueco]);
    contarBicicletasDisponibles.mockResolvedValue(
      new Map([[estacionConHueco.id.value, 1]]),
    );

    const resultado = await servicio.listar(GESTOR_ID);

    expect(listarEstaciones).toHaveBeenCalledWith(GESTOR_ID);
    expect(contarBicicletasDisponibles).toHaveBeenCalledWith(GESTOR_ID, [
      estacionConHueco.id.value,
    ]);
    expect(resultado).toEqual([
      {
        estacion: estacionConHueco,
        tieneHuecosLibres: true,
        tieneBicisDisponibles: true,
      },
    ]);
  });

  it('indica que no hay huecos ni bicis disponibles cuando la estación está llena', async () => {
    const estacionLlena = estacion(1);
    estacionLlena.anclarBicicleta('bici-no-disponible');
    listarEstaciones.mockResolvedValue([estacionLlena]);
    contarBicicletasDisponibles.mockResolvedValue(new Map());

    const resultado = await servicio.listar(GESTOR_ID);

    expect(resultado).toEqual([
      {
        estacion: estacionLlena,
        tieneHuecosLibres: false,
        tieneBicisDisponibles: false,
      },
    ]);
  });

  it('devuelve una lista vacía sin consultar disponibilidad si no hay estaciones', async () => {
    listarEstaciones.mockResolvedValue([]);

    await expect(servicio.listar(GESTOR_ID)).resolves.toEqual([]);

    expect(contarBicicletasDisponibles).not.toHaveBeenCalled();
  });
});
