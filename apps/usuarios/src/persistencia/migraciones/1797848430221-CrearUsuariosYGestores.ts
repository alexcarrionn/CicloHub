import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearUsuariosYGestores1797848430221 implements MigrationInterface {
  name = 'CrearUsuariosYGestores1797848430221';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "usuarios" ("id" uuid NOT NULL, "email" character varying(254) NOT NULL, "hash_contrasena" character varying(60) NOT NULL, "rol" character varying(10) NOT NULL, "estado" character varying(10) NOT NULL, "gestor_id" uuid, "nombre" text, "apellidos" text, "telefono" character varying(16), "fecha_nacimiento" date, "creado_en" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_usuarios_gestor_segun_rol" CHECK (("rol" = 'ADMIN') = ("gestor_id" IS NULL)), CONSTRAINT "ck_usuarios_estado" CHECK ("estado" IN ('PENDIENTE', 'ACTIVO')), CONSTRAINT "ck_usuarios_rol" CHECK ("rol" IN ('ADMIN', 'GESTOR', 'USUARIO')), CONSTRAINT "PK_d7281c63c176e152e4c531594a8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_usuarios_gestor_id" ON "usuarios"  ("gestor_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_usuarios_email" ON "usuarios"  ("email") `,
    );
    await queryRunner.query(
      `CREATE TABLE "gestores" ("id" uuid NOT NULL, "organizacion" text NOT NULL, "plan" character varying(10) NOT NULL, "creado_en" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_gestores_plan" CHECK ("plan" IN ('BASICO', 'PREMIUM')), CONSTRAINT "PK_bd3055e02e8ff03ffc118b8c473" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "gestores"`);
    await queryRunner.query(`DROP INDEX "public"."uq_usuarios_email"`);
    await queryRunner.query(`DROP INDEX "public"."idx_usuarios_gestor_id"`);
    await queryRunner.query(`DROP TABLE "usuarios"`);
  }
}
