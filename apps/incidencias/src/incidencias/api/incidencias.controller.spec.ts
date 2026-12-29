import { Test } from '@nestjs/testing';
import { AutenticacionGuard, RolesGuard } from '@app/contratos';
import type { UsuarioAutenticado } from '@app/contratos';
import {
  ResumenIncidencia,
  VistaIncidencias,
} from '../aplicacion/vista-incidencias';
import { EstadoIncidencia } from '../dominio/estado-incidencia';
import { TipoIncidencia } from '../dominio/tipo-incidencia';
import { IncidenciasController } from './incidencias.controller';

const GESTOR: UsuarioAutenticado = {
  usuarioId: 'cuenta-1',
  rol: 'GESTOR',
  gestorId: 'gestor-1',
};

const RESUMEN: ResumenIncidencia = {
  id: 'incidencia-1',
  tipo: TipoIncidencia.AVERIA,
  gestorId: 'gestor-1',
  bicicletaId: 'bici-1',
  estacionId: 'estacion-1',
  usuarioId: 'usuario-1',
  descripcion: 'Freno roto',
  estado: EstadoIncidencia.ABIERTA,
  creadaEn: new Date('2026-12-21T10:00:00.000Z'),
};

describe('IncidenciasController', () => {
  const vista = { listarDeGestor: jest.fn() };
  let controlador: IncidenciasController;

  beforeEach(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [IncidenciasController],
      providers: [{ provide: VistaIncidencias, useValue: vista }],
    })
      // Los guards se prueban en las pruebas de API: aquí solo la delegación.
      .overrideGuard(AutenticacionGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controlador = modulo.get(IncidenciasController);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('pide las incidencias del gestor del token con sus filtros', async () => {
    vista.listarDeGestor.mockResolvedValue([]);

    await controlador.listar(
      { estado: EstadoIncidencia.ABIERTA, tipo: TipoIncidencia.AVERIA },
      GESTOR,
    );

    expect(vista.listarDeGestor).toHaveBeenCalledWith('gestor-1', {
      estado: EstadoIncidencia.ABIERTA,
      tipo: TipoIncidencia.AVERIA,
    });
  });

  it('una cuenta sin gestor no ve las incidencias de ninguno', async () => {
    vista.listarDeGestor.mockResolvedValue([]);

    await controlador.listar({}, { ...GESTOR, gestorId: null });

    expect(vista.listarDeGestor).toHaveBeenCalledWith('', {});
  });

  it('devuelve las incidencias en el mismo orden y sin quién las reportó', async () => {
    vista.listarDeGestor.mockResolvedValue([
      RESUMEN,
      { ...RESUMEN, id: 'incidencia-2' },
    ]);

    const respuesta = await controlador.listar({}, GESTOR);

    expect(respuesta).toEqual([
      {
        id: 'incidencia-1',
        tipo: 'AVERIA',
        bicicletaId: 'bici-1',
        estacionId: 'estacion-1',
        descripcion: 'Freno roto',
        estado: 'ABIERTA',
        creadaEn: RESUMEN.creadaEn,
      },
      expect.objectContaining({ id: 'incidencia-2' }),
    ]);
  });
});
