import { UnexpectedError } from '../dominio/provisional';
import { Codigo } from '../dominio/codigo';
import { CodigoActivacion } from '../dominio/codigo-activacion';
import { CodigoActivacionNoGeneradoError } from '../dominio/errores/codigo-activacion-no-generado.error';
import { GeneradorCodigo } from '../dominio/generador-codigo';
import { Reloj } from '../dominio/reloj';
import { RepositorioCodigosActivacionEnMemoria } from '../infraestructura/repositorio-codigos-activacion-en-memoria';
import {
  INTENTOS_GENERAR_CODIGO,
  ServicioCodigosActivacionImpl,
} from './servicio-codigos-activacion.impl';

const GESTOR_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const AHORA = new Date('2026-12-14T10:00:00.000Z');

function codigo(valor: string): Codigo {
  return Codigo.create(valor).value as Codigo;
}

/** Generador que devuelve, en orden, los códigos que se le dan. */
class GeneradorFijo extends GeneradorCodigo {
  llamadas = 0;

  constructor(private readonly codigos: Codigo[]) {
    super();
  }

  generar(): Codigo {
    const siguiente =
      this.codigos[Math.min(this.llamadas, this.codigos.length - 1)];
    this.llamadas += 1;
    return siguiente;
  }
}

const relojFijo: Reloj = { ahora: () => AHORA };

describe('ServicioCodigosActivacionImpl.generar', () => {
  let repositorio: RepositorioCodigosActivacionEnMemoria;

  beforeEach(() => {
    repositorio = new RepositorioCodigosActivacionEnMemoria();
  });

  async function guardarExistente(valor: string): Promise<void> {
    await repositorio.save(
      CodigoActivacion.create({
        codigo: codigo(valor),
        gestorId: GESTOR_ID,
        ahora: AHORA,
      }),
    );
  }

  function servicio(generador: GeneradorCodigo): ServicioCodigosActivacionImpl {
    return new ServicioCodigosActivacionImpl(repositorio, generador, relojFijo);
  }

  it('genera y guarda un código ligado al gestor, con su caducidad', async () => {
    const generador = new GeneradorFijo([codigo('K7MX2QPA')]);

    const resultado = await servicio(generador).generar(GESTOR_ID);

    expect(resultado.isRight()).toBe(true);
    const generado = resultado.value as CodigoActivacion;
    expect(generado.codigo.valor).toBe('K7MX2QPA');
    expect(generado.gestorId).toBe(GESTOR_ID);
    expect(generado.emitidoEn).toEqual(AHORA);
    expect(generado.caducaEn).toEqual(new Date('2026-12-21T10:00:00.000Z'));
    expect(await repositorio.findById(generado.id)).toBe(generado);
  });

  // Caja blanca: bucle de reintentos (0 choques, 1 choque, n-1 y n choques).
  describe('bucle de reintentos', () => {
    it('sin choques: usa el primer código generado', async () => {
      const generador = new GeneradorFijo([codigo('AAAAAAAA')]);

      await servicio(generador).generar(GESTOR_ID);

      expect(generador.llamadas).toBe(1);
    });

    it('con un choque: genera otro código distinto del que ya existe', async () => {
      await guardarExistente('AAAAAAAA');
      const generador = new GeneradorFijo([
        codigo('AAAAAAAA'),
        codigo('BBBBBBBB'),
      ]);

      const resultado = await servicio(generador).generar(GESTOR_ID);

      expect(generador.llamadas).toBe(2);
      expect((resultado.value as CodigoActivacion).codigo.valor).toBe(
        'BBBBBBBB',
      );
    });

    it(`con ${INTENTOS_GENERAR_CODIGO - 1} choques: lo consigue en el último intento`, async () => {
      await guardarExistente('AAAAAAAA');
      const repetidos = Array.from(
        { length: INTENTOS_GENERAR_CODIGO - 1 },
        () => codigo('AAAAAAAA'),
      );
      const generador = new GeneradorFijo([...repetidos, codigo('BBBBBBBB')]);

      const resultado = await servicio(generador).generar(GESTOR_ID);

      expect(resultado.isRight()).toBe(true);
      expect(generador.llamadas).toBe(INTENTOS_GENERAR_CODIGO);
    });

    it(`con ${INTENTOS_GENERAR_CODIGO} choques: se rinde sin guardar nada`, async () => {
      await guardarExistente('AAAAAAAA');
      const generador = new GeneradorFijo([codigo('AAAAAAAA')]);

      const resultado = await servicio(generador).generar(GESTOR_ID);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CodigoActivacionNoGeneradoError);
      expect(generador.llamadas).toBe(INTENTOS_GENERAR_CODIGO);
      expect(repositorio.todos()).toHaveLength(1);
    });
  });

  it('si falla la base de datos devuelve un UnexpectedError', async () => {
    jest
      .spyOn(repositorio, 'save')
      .mockRejectedValue(new Error('conexión perdida'));
    const generador = new GeneradorFijo([codigo('K7MX2QPA')]);

    const resultado = await servicio(generador).generar(GESTOR_ID);

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(UnexpectedError);
  });
});
