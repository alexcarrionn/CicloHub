import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearUsuarios1797877361041 implements MigrationInterface {
  name = 'CrearUsuarios1797877361041';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "usuarios" ("id" uuid NOT NULL, "email" character varying(254) NOT NULL, "hash_contrasena" character varying(60) NOT NULL, "rol" character varying(10) NOT NULL, "estado" character varying(10) NOT NULL, "gestor_id" uuid, "nombre" text, "apellidos" text, "telefono" character varying(16), "fecha_nacimiento" date, "privacidad_aceptada_en" TIMESTAMP WITH TIME ZONE, CONSTRAINT "ck_usuarios_estado" CHECK ("estado" IN ('PENDIENTE', 'ACTIVO')), CONSTRAINT "ck_usuarios_rol" CHECK ("rol" IN ('ADMIN', 'GESTOR', 'USUARIO')), CONSTRAINT "PK_d7281c63c176e152e4c531594a8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_usuarios_gestor" ON "usuarios"  ("gestor_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_usuarios_email" ON "usuarios"  ("email") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."uq_usuarios_email"`);
    await queryRunner.query(`DROP INDEX "public"."idx_usuarios_gestor"`);
    await queryRunner.query(`DROP TABLE "usuarios"`);
  }
}
