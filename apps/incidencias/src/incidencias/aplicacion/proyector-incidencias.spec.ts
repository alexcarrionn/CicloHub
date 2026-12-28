import { EstadoIncidencia } from '../dominio/estado-incidencia';
import { IncidenciaCreadaEvent } from '../dominio/eventos/incidencia-creada.event';
import { TipoIncidencia } from '../dominio/tipo-incidencia';
import { VistaIncidenciasEnMemoria } from '../infraestructura/vista-incidencias-en-memoria';
import { ProyectorIncidencias } from './proyector-incidencias';

function creada(id: string, gestorId: string, hora: number) {
  return new IncidenciaCreadaEvent(
    id,
    TipoIncidencia.AVERIA,
    gestorId,
    `bici-${id}`,
    'estacion-1',
    'usuario-1',
    `Avería ${id}`,
    new Date(Date.UTC(2026, 11, 21, hora)),
  );
}

const EVENTOS = [
  creada('a', 'gestor-1', 9),
  creada('b', 'gestor-2', 10),
  creada('c', 'gestor-1', 11),
];

describe('ProyectorIncidencias', () => {
  let vista: VistaIncidenciasEnMemoria;
  let proyector: ProyectorIncidencias;

  async function proyectarTodos() {
    // eslint-disable-next-line no-restricted-syntax, no-await-in-loop -- los eventos se proyectan en orden, uno detrás de otro
    for (const evento of EVENTOS) await proyector.proyectar(evento);
  }

  beforeEach(() => {
    vista = new VistaIncidenciasEnMemoria();
    proyector = new ProyectorIncidencias(vista);
  });

  it('IncidenciaCreada aparece en la vista ABIERTA y con el gestor de la bici', async () => {
    await proyector.proyectar(EVENTOS[0]);

    expect(await vista.listarDeGestor('gestor-1')).toEqual([
      {
        id: 'a',
        tipo: TipoIncidencia.AVERIA,
        gestorId: 'gestor-1',
        bicicletaId: 'bici-a',
        estacionId: 'estacion-1',
        usuarioId: 'usuario-1',
        descripcion: 'Avería a',
        estado: EstadoIncidencia.ABIERTA,
        creadaEn: new Date(Date.UTC(2026, 11, 21, 9)),
      },
    ]);
  });

  it('cada gestor solo ve sus incidencias, de la más reciente a la más antigua', async () => {
    await proyectarTodos();

    const delGestor1 = await vista.listarDeGestor('gestor-1');
    expect(delGestor1.map((resumen) => resumen.id)).toEqual(['c', 'a']);
  });

  it('proyectar dos veces el mismo evento deja la vista igual (idempotencia)', async () => {
    await proyectarTodos();
    const antes = await vista.listarDeGestor('gestor-1');

    await proyector.proyectar(EVENTOS[0]);

    expect(await vista.listarDeGestor('gestor-1')).toEqual(antes);
  });

  it('vaciar la vista y reproducir los eventos la deja igual (reconstrucción)', async () => {
    await proyectarTodos();
    const antes = [
      ...(await vista.listarDeGestor('gestor-1')),
      ...(await vista.listarDeGestor('gestor-2')),
    ];

    await proyector.vaciar();
    expect(await vista.listarDeGestor('gestor-1')).toEqual([]);
    await proyectarTodos();

    expect([
      ...(await vista.listarDeGestor('gestor-1')),
      ...(await vista.listarDeGestor('gestor-2')),
    ]).toEqual(antes);
  });
});
