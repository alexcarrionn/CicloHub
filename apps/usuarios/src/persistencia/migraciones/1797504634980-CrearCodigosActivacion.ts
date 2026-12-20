import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearCodigosActivacion1797504634980 implements MigrationInterface {
  name = 'CrearCodigosActivacion1797504634980';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "codigos_activacion" ("id" uuid NOT NULL, "codigo" character varying(8) NOT NULL, "gestor_id" uuid NOT NULL, "emitido_en" TIMESTAMP WITH TIME ZONE NOT NULL, "caduca_en" TIMESTAMP WITH TIME ZONE NOT NULL, "usado_en" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_8dfb5f7205736bce08c1cf6c49a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_codigos_activacion_codigo" ON "codigos_activacion"  ("codigo") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_codigos_activacion_gestor" ON "codigos_activacion"  ("gestor_id") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_codigos_activacion_gestor"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_codigos_activacion_codigo"`,
    );
    await queryRunner.query(`DROP TABLE "codigos_activacion"`);
  }
}
