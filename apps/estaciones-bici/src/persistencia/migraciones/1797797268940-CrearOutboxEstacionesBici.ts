import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearOutboxEstacionesBici1797797268940 implements MigrationInterface {
  name = 'CrearOutboxEstacionesBici1797797268940';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "outbox" ("id_evento" uuid NOT NULL, "tipo" character varying NOT NULL, "topic" character varying NOT NULL, "clave" character varying NOT NULL, "payload" jsonb NOT NULL, "creado_en" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP, "publicado_en" TIMESTAMP WITH TIME ZONE, "intentos" integer NOT NULL DEFAULT 0, "ultimo_error" text, CONSTRAINT "PK_outbox_id_evento" PRIMARY KEY ("id_evento"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_outbox_pendientes" ON "outbox" ("creado_en", "id_evento") WHERE "publicado_en" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_outbox_pendientes"`);
    await queryRunner.query(`DROP TABLE "outbox"`);
  }
}
