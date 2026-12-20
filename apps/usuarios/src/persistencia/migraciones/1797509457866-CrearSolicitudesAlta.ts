import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearSolicitudesAlta1797509457866 implements MigrationInterface {
  name = 'CrearSolicitudesAlta1797509457866';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "solicitudes_alta" ("id" uuid NOT NULL, "nombre" text NOT NULL, "apellidos" text NOT NULL, "organizacion" text NOT NULL, "telefono" character varying(16) NOT NULL, "email" character varying(254) NOT NULL, "hash_contrasena" character varying(60) NOT NULL, "plan" character varying(10) NOT NULL, "estado" character varying(10) NOT NULL, "creada_en" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_solicitudes_alta_estado" CHECK ("estado" IN ('PENDIENTE', 'AUTORIZADA', 'RECHAZADA')), CONSTRAINT "ck_solicitudes_alta_plan" CHECK ("plan" IN ('BASICO', 'PREMIUM')), CONSTRAINT "PK_23199bd963ab595ea37612e8cf7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_solicitudes_alta_email_pendiente" ON "solicitudes_alta"  ("email") WHERE "estado" = 'PENDIENTE'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."uq_solicitudes_alta_email_pendiente"`,
    );
    await queryRunner.query(`DROP TABLE "solicitudes_alta"`);
  }
}
