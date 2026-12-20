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
    await queryRunner.query(
      `ALTER TABLE "historial_bicicletas" ADD CONSTRAINT "FK_897c0d308d5a0b52e4704fadae2" FOREIGN KEY ("bicicleta_id") REFERENCES "bicicletas"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "historial_bicicletas" ADD CONSTRAINT "FK_33e8f5e53b27772dd1541c960f2" FOREIGN KEY ("estacion_id") REFERENCES "estaciones"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    // Las bicis dadas de alta antes de esta migración empiezan su histórico en
    // la estación en la que están ancladas, con la fecha del alta
    await queryRunner.query(
      `INSERT INTO "historial_bicicletas" ("id", "gestor_id", "bicicleta_id", "estacion_id", "llegada_en") SELECT gen_random_uuid(), b."gestor_id", b."id", a."estacion_id", b."fecha_alta" FROM "bicicletas" b JOIN "anclajes" a ON a."bicicleta_id" = b."id"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "historial_bicicletas" DROP CONSTRAINT "FK_33e8f5e53b27772dd1541c960f2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "historial_bicicletas" DROP CONSTRAINT "FK_897c0d308d5a0b52e4704fadae2"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_historial_bicicletas_gestor_bici"`,
    );
    await queryRunner.query(`DROP TABLE "historial_bicicletas"`);
  }
}
