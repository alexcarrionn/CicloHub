import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearOutboxUsuarios1797849238610 implements MigrationInterface {
  name = 'CrearOutboxUsuarios1797849238610';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "outbox" ("id_evento" uuid NOT NULL, "tipo" character varying NOT NULL, "topic" character varying NOT NULL, "clave" character varying NOT NULL, "secuencia" bigint NOT NULL, "payload" jsonb NOT NULL, "creado_en" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "publicado_en" TIMESTAMP WITH TIME ZONE, "intentos" integer NOT NULL DEFAULT '0', "ultimo_error" text, CONSTRAINT "PK_72bd82f17f5794a7d0f09565978" PRIMARY KEY ("id_evento"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_outbox_clave_secuencia" ON "outbox"  ("clave", "secuencia") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_outbox_pendientes_orden" ON "outbox"  ("clave", "secuencia") WHERE "publicado_en" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_outbox_pendientes" ON "outbox"  ("creado_en", "id_evento") WHERE "publicado_en" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_outbox_pendientes"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_outbox_pendientes_orden"`,
    );
    await queryRunner.query(`DROP INDEX "public"."UQ_outbox_clave_secuencia"`);
    await queryRunner.query(`DROP TABLE "outbox"`);
  }
}
