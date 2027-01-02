import { MigrationInterface, QueryRunner } from 'typeorm';

/** Copia del plan de cada gestor, para aplicar sus máximos (E3-208). */
export class CrearPlanesGestores1798884000000 implements MigrationInterface {
  name = 'CrearPlanesGestores1798884000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "planes_gestores" ("gestor_id" uuid NOT NULL, "plan" character varying NOT NULL, CONSTRAINT "CK_planes_gestores_plan" CHECK ("plan" IN ('BASICO', 'PREMIUM')), CONSTRAINT "PK_planes_gestores" PRIMARY KEY ("gestor_id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "planes_gestores"`);
  }
}
