import { MigrationInterface, QueryRunner } from 'typeorm';

export class AnadirLimitesUsoAGestores1798740928632 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "gestores" ADD "limite_diario_minutos" integer NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "gestores" ADD "limite_semanal_minutos" integer NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "gestores" ADD CONSTRAINT "ck_gestores_limite_diario_no_negativo" CHECK ("limite_diario_minutos" IS NULL OR "limite_diario_minutos" >= 0)`,
    );
    await queryRunner.query(
      `ALTER TABLE "gestores" ADD CONSTRAINT "ck_gestores_limite_semanal_no_negativo" CHECK ("limite_semanal_minutos" IS NULL OR "limite_semanal_minutos" >= 0)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "gestores" DROP CONSTRAINT "ck_gestores_limite_semanal_no_negativo"`,
    );
    await queryRunner.query(
      `ALTER TABLE "gestores" DROP CONSTRAINT "ck_gestores_limite_diario_no_negativo"`,
    );
    await queryRunner.query(
      `ALTER TABLE "gestores" DROP COLUMN "limite_semanal_minutos"`,
    );
    await queryRunner.query(
      `ALTER TABLE "gestores" DROP COLUMN "limite_diario_minutos"`,
    );
  }
}
