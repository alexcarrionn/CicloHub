import { MigrationInterface, QueryRunner } from 'typeorm';

/** Un usuario no puede tener dos alquileres abiertos a la vez (E3-69). */
export class AnadirAlquilerActivoUnicoPorUsuario1798502400000 implements MigrationInterface {
  name = 'AnadirAlquilerActivoUnicoPorUsuario1798502400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_alquileres_usuario_activo" ON "alquileres" ("usuario_id") WHERE "fecha_fin" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."UQ_alquileres_usuario_activo"`,
    );
  }
}
