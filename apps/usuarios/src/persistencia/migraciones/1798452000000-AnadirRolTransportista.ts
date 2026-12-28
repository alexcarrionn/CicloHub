import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Rol TRANSPORTISTA (E3-89). Escrita a mano: para cambiar la longitud, TypeORM
 * genera un DROP y ADD de la columna, que perdería el rol de cada usuario.
 */
export class AnadirRolTransportista1798452000000 implements MigrationInterface {
  name = 'AnadirRolTransportista1798452000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "usuarios" DROP CONSTRAINT "ck_usuarios_rol"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuarios" ALTER COLUMN "rol" TYPE character varying(15)`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuarios" ADD CONSTRAINT "ck_usuarios_rol" CHECK ("rol" IN ('ADMIN', 'GESTOR', 'USUARIO', 'TRANSPORTISTA'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Sin el rol, esas cuentas no pueden existir. La semilla las vuelve a crear.
    await queryRunner.query(
      `DELETE FROM "usuarios" WHERE "rol" = 'TRANSPORTISTA'`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuarios" DROP CONSTRAINT "ck_usuarios_rol"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuarios" ALTER COLUMN "rol" TYPE character varying(10)`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuarios" ADD CONSTRAINT "ck_usuarios_rol" CHECK ("rol" IN ('ADMIN', 'GESTOR', 'USUARIO'))`,
    );
  }
}
