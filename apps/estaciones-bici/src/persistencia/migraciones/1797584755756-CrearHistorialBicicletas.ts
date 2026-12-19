import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearHistorialBicicletas1797584755756 implements MigrationInterface {
  name = 'CrearHistorialBicicletas1797584755756';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "historial_bicicletas" ("id" uuid NOT NULL, "gestor_id" character varying NOT NULL, "bicicleta_id" uuid NOT NULL, "estacion_id" uuid NOT NULL, "llegada_en" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_784daa65f7bf311fbaa25b8ef13" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_historial_bicicletas_gestor_bici" ON "historial_bicicletas"  ("gestor_id", "bicicleta_id", "llegada_en") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_historial_bicicletas_gestor_bici"`,
    );
    await queryRunner.query(`DROP TABLE "historial_bicicletas"`);
  }
}
