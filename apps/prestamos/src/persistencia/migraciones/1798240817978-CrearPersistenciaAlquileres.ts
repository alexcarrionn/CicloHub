import { MigrationInterface, QueryRunner } from 'typeorm';

/** Esquema de alquileres, proyecciones locales y Outbox (E3-17). */
export class CrearPersistenciaAlquileres1798240817978 implements MigrationInterface {
  name = 'CrearPersistenciaAlquileres1798240817978';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "alquileres" ("id" uuid NOT NULL, "bicicleta_id" uuid NOT NULL, "usuario_id" uuid NOT NULL, "gestor_id" uuid NOT NULL, "fecha_inicio" TIMESTAMP WITH TIME ZONE NOT NULL, "fecha_fin" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_alquileres_id" PRIMARY KEY ("id"), CONSTRAINT "CK_alquileres_fin_no_anterior_inicio" CHECK ("fecha_fin" IS NULL OR "fecha_fin" >= "fecha_inicio"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_alquileres_bicicleta_activa" ON "alquileres" ("bicicleta_id") WHERE "fecha_fin" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_alquileres_gestor_usuario_inicio" ON "alquileres" ("gestor_id", "usuario_id", "fecha_inicio")`,
    );

    await queryRunner.query(
      `CREATE TABLE "bicicletas_alquilables" ("id" uuid NOT NULL, "gestor_id" uuid NOT NULL, "estado" character varying(20) NOT NULL, CONSTRAINT "PK_bicicletas_alquilables_id" PRIMARY KEY ("id"), CONSTRAINT "CK_bicicletas_alquilables_estado" CHECK ("estado" IN ('DISPONIBLE', 'ALQUILADA', 'EN_TRANSITO', 'NO_DISPONIBLE', 'BAJA')))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bicicletas_alquilables_gestor_id" ON "bicicletas_alquilables" ("gestor_id", "id")`,
    );

    await queryRunner.query(
      `CREATE TABLE "limites_uso" ("gestor_id" uuid NOT NULL, "limite_diario_minutos" integer, "limite_semanal_minutos" integer, CONSTRAINT "PK_limites_uso_gestor" PRIMARY KEY ("gestor_id"), CONSTRAINT "CK_limites_uso_diario_no_negativo" CHECK ("limite_diario_minutos" IS NULL OR "limite_diario_minutos" >= 0), CONSTRAINT "CK_limites_uso_semanal_no_negativo" CHECK ("limite_semanal_minutos" IS NULL OR "limite_semanal_minutos" >= 0))`,
    );

    await queryRunner.query(
      `CREATE TABLE "eventos_procesados" ("id_evento" uuid NOT NULL, "tipo" character varying NOT NULL, "procesado_en" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "PK_eventos_procesados_id_evento" PRIMARY KEY ("id_evento"))`,
    );

    await queryRunner.query(
      `CREATE TABLE "outbox" ("id_evento" uuid NOT NULL, "tipo" character varying NOT NULL, "topic" character varying NOT NULL, "clave" character varying NOT NULL, "secuencia" bigint NOT NULL, "payload" jsonb NOT NULL, "creado_en" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP, "publicado_en" TIMESTAMP WITH TIME ZONE, "intentos" integer NOT NULL DEFAULT 0, "ultimo_error" text, CONSTRAINT "PK_outbox_id_evento" PRIMARY KEY ("id_evento"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_outbox_clave_secuencia" ON "outbox" ("clave", "secuencia")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_outbox_pendientes_orden" ON "outbox" ("clave", "secuencia") WHERE "publicado_en" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_outbox_pendientes" ON "outbox" ("creado_en", "id_evento") WHERE "publicado_en" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "outbox"`);
    await queryRunner.query(`DROP TABLE "eventos_procesados"`);
    await queryRunner.query(`DROP TABLE "limites_uso"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_bicicletas_alquilables_gestor_id"`,
    );
    await queryRunner.query(`DROP TABLE "bicicletas_alquilables"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_alquileres_gestor_usuario_inicio"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_alquileres_bicicleta_activa"`,
    );
    await queryRunner.query(`DROP TABLE "alquileres"`);
  }
}
