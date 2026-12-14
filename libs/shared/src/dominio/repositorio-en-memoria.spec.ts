import { Entity } from './entity';
import { RepositorioEnMemoria } from './repositorio-en-memoria';
import { Repository } from './repository';
import { UniqueEntityID } from './unique-entity-id';

interface BicicletaPruebaProps {
  modelo: string;
}

/** Entidad mínima para probar el repositorio */
class BicicletaPrueba extends Entity<BicicletaPruebaProps> {
  get modelo(): string {
    return this.props.modelo;
  }

  static create(modelo: string, id?: UniqueEntityID): BicicletaPrueba {
    return new BicicletaPrueba({ modelo }, id);
  }
}

describe('RepositorioEnMemoria', () => {
  let repositorio: RepositorioEnMemoria<BicicletaPrueba>;

  beforeEach(() => {
    repositorio = new RepositorioEnMemoria<BicicletaPrueba>();
  });

  it('se puede usar donde se espera un Repository', () => {
    expect(repositorio).toBeInstanceOf(Repository);
  });

  it('recupera por su id la entidad guardada', async () => {
    const bici = BicicletaPrueba.create('Urbana');
    await repositorio.save(bici);

    const encontrada = await repositorio.findById(bici.id.value);

    expect(encontrada).toBe(bici);
  });

  it('devuelve null si no existe ninguna entidad con ese id', async () => {
    const encontrada = await repositorio.findById(
      UniqueEntityID.create().value,
    );

    expect(encontrada).toBeNull();
  });

  it('sustituye la entidad si se guarda otra con el mismo id', async () => {
    const id = UniqueEntityID.create();
    await repositorio.save(BicicletaPrueba.create('Urbana', id));

    await repositorio.save(BicicletaPrueba.create('Eléctrica', id));
    const encontrada = await repositorio.findById(id.value);

    expect(encontrada?.modelo).toBe('Eléctrica');
  });

  it('borra una entidad que existe y lo indica', async () => {
    const bici = BicicletaPrueba.create('Urbana');
    await repositorio.save(bici);

    const borrada = await repositorio.remove(bici.id.value);

    expect(borrada).toBe(true);
    expect(await repositorio.findById(bici.id.value)).toBeNull();
  });

  it('indica que no ha borrado nada si la entidad no existe', async () => {
    const borrada = await repositorio.remove(UniqueEntityID.create().value);

    expect(borrada).toBe(false);
  });

  it('devuelve todas las entidades guardadas', async () => {
    const urbana = BicicletaPrueba.create('Urbana');
    const electrica = BicicletaPrueba.create('Eléctrica');
    await repositorio.save(urbana);
    await repositorio.save(electrica);

    const todas = repositorio.todas();

    expect(todas).toEqual([urbana, electrica]);
  });
});
