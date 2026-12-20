import { MigrationInterface, QueryRunner } from 'typeorm';

export class AsegurarOrdenOutbox1797801889663 implements MigrationInterface {
  name = 'AsegurarOrdenOutbox1797801889663';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "outbox" ADD "secuencia" bigint`);
    await queryRunner.query(
      `WITH "eventos_ordenados" AS (SELECT "id_evento", ROW_NUMBER() OVER (PARTITION BY "clave" ORDER BY COALESCE(("payload" ->> 'ocurridoEn')::timestamp with time zone, "creado_en"), "creado_en", "id_evento") AS "secuencia" FROM "outbox") UPDATE "outbox" SET "secuencia" = "eventos_ordenados"."secuencia" FROM "eventos_ordenados" WHERE "outbox"."id_evento" = "eventos_ordenados"."id_evento"`,
    );
    await queryRunner.query(
      `ALTER TABLE "outbox" ALTER COLUMN "secuencia" SET NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_outbox_clave_secuencia" ON "outbox" ("clave", "secuencia")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_outbox_pendientes_orden" ON "outbox" ("clave", "secuencia") WHERE "publicado_en" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_outbox_pendientes_orden"`,
    );
    await queryRunner.query(`DROP INDEX "public"."UQ_outbox_clave_secuencia"`);
    await queryRunner.query(`ALTER TABLE "outbox" DROP COLUMN "secuencia"`);
  }
}
