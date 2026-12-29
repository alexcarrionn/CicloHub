import { ResumenIncidencia } from '../aplicacion/vista-incidencias';
import { EstadoIncidencia } from '../dominio/estado-incidencia';
import { TipoIncidencia } from '../dominio/tipo-incidencia';
import { IncidenciaVistaMapper } from './incidencia-vista.mapper';

const RESUMEN: ResumenIncidencia = {
  id: 'incidencia-1',
  tipo: TipoIncidencia.ESTACION_LLENA,
  gestorId: 'gestor-1',
  bicicletaId: 'bici-1',
  estacionId: 'estacion-1',
  usuarioId: 'usuario-1',
  descripcion: 'Freno roto',
  estado: EstadoIncidencia.ABIERTA,
  creadaEn: new Date('2026-12-21T10:00:00.000Z'),
};

describe('IncidenciaVistaMapper', () => {
  it('usa el id de la incidencia como _id del documento', () => {
    const { _id: id, ...campos } = IncidenciaVistaMapper.aPersistencia(RESUMEN);

    expect(id).toBe('incidencia-1');
    expect(campos.tipo).toBe(TipoIncidencia.ESTACION_LLENA);
    expect(campos.gestorId).toBe('gestor-1');
    expect(campos.estado).toBe(EstadoIncidencia.ABIERTA);
  });

  it('ida y vuelta: el documento vuelve a dar el mismo resumen', () => {
    expect(
      IncidenciaVistaMapper.aDominio(
        IncidenciaVistaMapper.aPersistencia(RESUMEN),
      ),
    ).toEqual(RESUMEN);
  });
});
