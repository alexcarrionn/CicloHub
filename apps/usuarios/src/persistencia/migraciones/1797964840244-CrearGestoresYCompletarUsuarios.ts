import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearGestoresYCompletarUsuarios1797964840244 implements MigrationInterface {
  name = 'CrearGestoresYCompletarUsuarios1797964840244';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "gestores" ("id" uuid NOT NULL, "organizacion" text NOT NULL, "plan" character varying(10) NOT NULL, "creado_en" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_gestores_plan" CHECK ("plan" IN ('BASICO', 'PREMIUM')), CONSTRAINT "PK_bd3055e02e8ff03ffc118b8c473" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuarios" ADD "creado_en" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuarios" ADD CONSTRAINT "ck_usuarios_gestor_segun_rol" CHECK (("rol" = 'ADMIN') = ("gestor_id" IS NULL))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "usuarios" DROP CONSTRAINT "ck_usuarios_gestor_segun_rol"`,
    );
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "creado_en"`);
    await queryRunner.query(`DROP TABLE "gestores"`);
  }
}
