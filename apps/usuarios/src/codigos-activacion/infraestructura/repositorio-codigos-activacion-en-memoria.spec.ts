import { Codigo } from '../dominio/codigo';
import { CodigoActivacion } from '../dominio/codigo-activacion';
import { RepositorioCodigosActivacionEnMemoria } from './repositorio-codigos-activacion-en-memoria';

function codigo(valor: string): Codigo {
  return Codigo.create(valor).value as Codigo;
}

describe('RepositorioCodigosActivacionEnMemoria', () => {
  let repositorio: RepositorioCodigosActivacionEnMemoria;
  let guardado: CodigoActivacion;

  beforeEach(async () => {
    repositorio = new RepositorioCodigosActivacionEnMemoria();
    guardado = CodigoActivacion.create({
      codigo: codigo('K7MX2QPA'),
      gestorId: '3b241101-e2bb-4255-8caf-4136c566a962',
      ahora: new Date('2026-12-14T10:00:00.000Z'),
    });
    await repositorio.save(guardado);
  });

  it('sabe si un código ya existe', async () => {
    expect(await repositorio.existeCodigo(codigo('K7MX2QPA'))).toBe(true);
    expect(await repositorio.existeCodigo(codigo('BBBBBBBB'))).toBe(false);
  });

  it('busca un código por su texto', async () => {
    expect(await repositorio.findByCodigo(codigo('K7MX2QPA'))).toBe(guardado);
    expect(await repositorio.findByCodigo(codigo('BBBBBBBB'))).toBeNull();
  });

  it('busca por id solo entre los códigos del gestor', async () => {
    const id = guardado.id.value;

    expect(await repositorio.findByIdDeGestor(id, guardado.gestorId)).toBe(
      guardado,
    );
    expect(
      await repositorio.findByIdDeGestor(
        id,
        '9f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f',
      ),
    ).toBeNull();
  });
});
