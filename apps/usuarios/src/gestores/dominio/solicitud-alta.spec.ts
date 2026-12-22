import { UniqueEntityID } from '@app/shared';
import { Email } from '../../autenticacion/dominio/email';
import { DatoSolicitudNoValidoError } from './errores/dato-solicitud-no-valido.error';
import { SolicitudYaRevisadaError } from './errores/solicitud-ya-revisada.error';
import { EstadoSolicitud } from './estado-solicitud';
import { NombrePlan, Plan } from './plan';
import { DatosSolicitud, SolicitudAlta } from './solicitud-alta';

const ID_SOLICITUD = '6f0c7a52-1d8e-4b7a-9c3e-2a1b5d4e8f90';

/** Datos de una solicitud correcta, con los cambios que necesite cada caso. */
function datosSolicitud(cambios: Partial<DatosSolicitud> = {}): DatosSolicitud {
  return {
    nombre: 'Lucía',
    apellidos: 'Martínez Pérez',
    organizacion: 'Ayuntamiento de Murcia',
    telefono: '+34968000000',
    email: Email.create('lucia@ayto-ejemplo.es').value as Email,
    hashContrasena: 'hash-de-prueba',
    plan: Plan.create('BASICO').value as Plan,
    ...cambios,
  };
}

describe('SolicitudAlta', () => {
  describe('solicitar', () => {
    it('crea la solicitud pendiente con sus datos', () => {
      const resultado = SolicitudAlta.solicitar(datosSolicitud());

      expect(resultado.isRight()).toBe(true);
      const solicitud = resultado.value as SolicitudAlta;
      expect(solicitud.estado).toBe(EstadoSolicitud.PENDIENTE);
      expect(solicitud.estaPendiente()).toBe(true);
      expect(solicitud.plan.nombre).toBe(NombrePlan.BASICO);
      expect(solicitud.email.valor).toBe('lucia@ayto-ejemplo.es');
      expect(solicitud.hashContrasena).toBe('hash-de-prueba');
    });

    it('quita los espacios de los textos y del teléfono', () => {
      const solicitud = SolicitudAlta.solicitar(
        datosSolicitud({
          nombre: '  Lucía ',
          apellidos: ' Martínez Pérez ',
          organizacion: ' Ayuntamiento de Murcia ',
          telefono: '+34 968 00 00 00',
        }),
      ).value as SolicitudAlta;

      expect(solicitud).toMatchObject({
        nombre: 'Lucía',
        apellidos: 'Martínez Pérez',
        organizacion: 'Ayuntamiento de Murcia',
        telefono: '+34968000000',
      });
    });
  });

  // Caja blanca de create() con primerCampoNoValido(): un camino por cada
  // campo que puede fallar y otro en el que todos son válidos.
  describe('create: pruebas de camino básico', () => {
    it.each([
      ['nombre', { nombre: '   ' }],
      ['apellidos', { apellidos: '' }],
      ['organizacion', { organizacion: ' ' }],
      ['telefono', { telefono: '96800000a' }],
    ] as const)('rechaza la solicitud si %s no es válido', (campo, cambios) => {
      const resultado = SolicitudAlta.solicitar(datosSolicitud(cambios));

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(DatoSolicitudNoValidoError);
      expect(resultado.value).toMatchObject({ campo });
    });

    it('informa del primer campo que falla', () => {
      const resultado = SolicitudAlta.solicitar(
        datosSolicitud({ nombre: '', telefono: '' }),
      );

      expect(resultado.value).toMatchObject({ campo: 'nombre' });
    });

    it('reconstruye una solicitud guardada con su id y su estado', () => {
      const id = UniqueEntityID.create(ID_SOLICITUD);

      const resultado = SolicitudAlta.create(
        { ...datosSolicitud(), estado: EstadoSolicitud.RECHAZADA },
        id,
      );

      const solicitud = resultado.value as SolicitudAlta;
      expect(solicitud.id.equals(id)).toBe(true);
      expect(solicitud.estado).toBe(EstadoSolicitud.RECHAZADA);
      expect(solicitud.estaPendiente()).toBe(false);
    });
  });

  // Caja blanca de revisar(), común a autorizar() y rechazar(): un camino con
  // la solicitud pendiente y otro con cada estado ya revisado.
  describe('autorizar y rechazar: pruebas de camino básico', () => {
    function solicitudPendiente(): SolicitudAlta {
      return SolicitudAlta.solicitar(datosSolicitud()).value as SolicitudAlta;
    }

    function solicitudEn(estado: EstadoSolicitud): SolicitudAlta {
      return SolicitudAlta.create({ ...datosSolicitud(), estado })
        .value as SolicitudAlta;
    }

    it('autorizar deja la solicitud pendiente en AUTORIZADA', () => {
      const solicitud = solicitudPendiente();

      const resultado = solicitud.autorizar();

      expect(resultado.isRight()).toBe(true);
      expect(solicitud.estado).toBe(EstadoSolicitud.AUTORIZADA);
      expect(solicitud.estaPendiente()).toBe(false);
    });

    it('rechazar deja la solicitud pendiente en RECHAZADA', () => {
      const solicitud = solicitudPendiente();

      const resultado = solicitud.rechazar();

      expect(resultado.isRight()).toBe(true);
      expect(solicitud.estado).toBe(EstadoSolicitud.RECHAZADA);
    });

    // Tabla de decisión: estado ya revisado × operación.
    it.each([
      [EstadoSolicitud.AUTORIZADA, 'autorizar'],
      [EstadoSolicitud.AUTORIZADA, 'rechazar'],
      [EstadoSolicitud.RECHAZADA, 'autorizar'],
      [EstadoSolicitud.RECHAZADA, 'rechazar'],
    ] as const)(
      'con la solicitud %s, %s devuelve SolicitudYaRevisadaError y no cambia el estado',
      (estado, operacion) => {
        const solicitud = solicitudEn(estado);

        const resultado = solicitud[operacion]();

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(SolicitudYaRevisadaError);
        expect(resultado.value).toMatchObject({ estado });
        expect(solicitud.estado).toBe(estado);
      },
    );

    it('no registra eventos: el evento es del gestor que se crea', () => {
      const solicitud = solicitudPendiente();

      solicitud.autorizar();

      expect(solicitud.pullDomainEvents()).toHaveLength(0);
    });
  });

  // Caja negra: valores límite del teléfono. Es un + obligatorio y de 10 a 12
  // cifras (prefijo de 1 a 3 y número de 9). Ver FORMATO_TELEFONO.
  describe('teléfono: valores límite', () => {
    it.each([
      ['sin prefijo', '968000000', false],
      ['+ y 9 cifras', '+968000000', false],
      ['+ y 10 cifras', '+1968000000', true],
      ['+ y 12 cifras', '+351968000000', true],
      ['+ y 13 cifras', '+3519680000000', false],
      ['+ en medio', '34+968000000', false],
    ])('%s: %s', (_caso, telefono, valido) => {
      const resultado = SolicitudAlta.solicitar(datosSolicitud({ telefono }));

      expect(resultado.isRight()).toBe(valido);
    });
  });
});
