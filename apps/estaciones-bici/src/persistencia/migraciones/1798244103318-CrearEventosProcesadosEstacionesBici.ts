import { MigrationInterface, QueryRunner } from 'typeorm';

/** Registro idempotente para los eventos de integración que consume el servicio. */
export class CrearEventosProcesadosEstacionesBici1798244103318 implements MigrationInterface {
  name = 'CrearEventosProcesadosEstacionesBici1798244103318';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "eventos_procesados" ("id_evento" uuid NOT NULL, "tipo" character varying NOT NULL, "procesado_en" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "PK_eventos_procesados_estaciones_bici" PRIMARY KEY ("id_evento"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "eventos_procesados"`);
  }
}
