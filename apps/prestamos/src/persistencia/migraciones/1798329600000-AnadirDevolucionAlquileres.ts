import { MigrationInterface, QueryRunner } from 'typeorm';

/** Estación de devolución y tiempo extra por estación llena (E3-72). */
export class AnadirDevolucionAlquileres1798329600000 implements MigrationInterface {
  name = 'AnadirDevolucionAlquileres1798329600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "alquileres" ADD "estacion_fin_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "alquileres" ADD "minutos_extra" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "alquileres" ADD CONSTRAINT "CK_alquileres_minutos_extra_no_negativos" CHECK ("minutos_extra" >= 0)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "alquileres" DROP CONSTRAINT "CK_alquileres_minutos_extra_no_negativos"`,
    );
    await queryRunner.query(
      `ALTER TABLE "alquileres" DROP COLUMN "minutos_extra"`,
    );
    await queryRunner.query(
      `ALTER TABLE "alquileres" DROP COLUMN "estacion_fin_id"`,
    );
  }
}
