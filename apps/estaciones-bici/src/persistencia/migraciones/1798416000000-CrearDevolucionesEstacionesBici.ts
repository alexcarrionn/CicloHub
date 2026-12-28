import { MigrationInterface, QueryRunner } from 'typeorm';

/** Intentos de devolución, para compensar solo el intento que falló (E3-72). */
export class CrearDevolucionesEstacionesBici1798416000000 implements MigrationInterface {
  name = 'CrearDevolucionesEstacionesBici1798416000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "devoluciones" ("intento_id" uuid NOT NULL, "bicicleta_id" uuid NOT NULL, "gestor_id" uuid NOT NULL, "estacion_id" uuid NOT NULL, "paso_id" uuid, "estado" character varying(10) NOT NULL, "creado_en" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_devoluciones_intento_id" PRIMARY KEY ("intento_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_devoluciones_gestor_id" ON "devoluciones" ("gestor_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_devoluciones_gestor_id"`);
    await queryRunner.query(`DROP TABLE "devoluciones"`);
  }
}
