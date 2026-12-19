import { Email } from '../../autenticacion/dominio/email';
import { EstadoSolicitud } from '../dominio/estado-solicitud';
import { NombrePlan, Plan } from '../dominio/plan';
import { SolicitudAlta } from '../dominio/solicitud-alta';
import { SolicitudAltaEntityMapper } from './solicitud-alta-entity.mapper';
import { SolicitudAltaEntity } from './solicitud-alta.entity';

function solicitudDePrueba(): SolicitudAlta {
  return SolicitudAlta.solicitar({
    nombre: 'Lucía',
    apellidos: 'Martínez Pérez',
    organizacion: 'Ayuntamiento de Murcia',
    telefono: '+34968000000',
    email: Email.create('lucia@ayto-ejemplo.es').value as Email,
    hashContrasena: 'hash-de-prueba',
    plan: Plan.create('BASICO').value as Plan,
  }).value as SolicitudAlta;
}

describe('SolicitudAltaEntityMapper', () => {
  it('pasa a la fila todos los datos, con el email y el plan como texto', () => {
    const solicitud = solicitudDePrueba();

    const fila = SolicitudAltaEntityMapper.aPersistencia(solicitud);

    expect(fila).toBeInstanceOf(SolicitudAltaEntity);
    expect(fila).toEqual({
      id: solicitud.id.value,
      nombre: 'Lucía',
      apellidos: 'Martínez Pérez',
      organizacion: 'Ayuntamiento de Murcia',
      telefono: '+34968000000',
      email: 'lucia@ayto-ejemplo.es',
      hashContrasena: 'hash-de-prueba',
      plan: 'BASICO',
      estado: 'PENDIENTE',
    });
  });

  it('reconstruye la misma solicitud, con su id, a partir de la fila', () => {
    const solicitud = solicitudDePrueba();

    const reconstruida = SolicitudAltaEntityMapper.aDominio(
      SolicitudAltaEntityMapper.aPersistencia(solicitud),
    );

    expect(reconstruida.equals(solicitud)).toBe(true);
    expect(reconstruida.email.equals(solicitud.email)).toBe(true);
    expect(reconstruida.plan.nombre).toBe(NombrePlan.BASICO);
    expect(reconstruida.estado).toBe(EstadoSolicitud.PENDIENTE);
    expect(reconstruida.pullDomainEvents()).toHaveLength(0);
  });

  // Caja negra: una fila con datos que el dominio no acepta es un fallo
  // inesperado (datos corruptos), no un error de negocio.
  it.each([
    ['email', { email: 'no-es-un-email' }],
    ['plan', { plan: 'ORO' }],
    ['estado', { estado: 'BORRADA' }],
    ['datos', { telefono: '123' }],
  ])('lanza un error si la fila tiene %s no válido', (campo, cambios) => {
    const fila = Object.assign(
      SolicitudAltaEntityMapper.aPersistencia(solicitudDePrueba()),
      cambios,
    );

    expect(() => SolicitudAltaEntityMapper.aDominio(fila)).toThrow(
      new RegExp(`con ${campo} no válido`),
    );
  });
});
