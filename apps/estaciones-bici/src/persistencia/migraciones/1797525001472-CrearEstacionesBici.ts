import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearEstacionesBici1797525001472 implements MigrationInterface {
  name = 'CrearEstacionesBici1797525001472';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "bicicletas" ("id" uuid NOT NULL, "gestor_id" character varying NOT NULL, "codigo_bicicleta" character varying NOT NULL, "fecha_baja" TIMESTAMP WITH TIME ZONE, "modelo" character varying NOT NULL, "estado" character varying NOT NULL, "fecha_alta" TIMESTAMP WITH TIME ZONE NOT NULL, "motivo_baja" character varying, CONSTRAINT "UQ_5bb0a92863a7754e34647b74d7e" UNIQUE ("codigo_bicicleta"), CONSTRAINT "PK_ada784a6d6c4e6c34dc4dc19aef" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ea73112243cc7c30322c9119bb" ON "bicicletas"  ("gestor_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "anclajes" ("id" uuid NOT NULL, "numero" integer NOT NULL, "estado" character varying NOT NULL, "bicicleta_id" uuid, "estacion_id" uuid NOT NULL, CONSTRAINT "UQ_d426d2405e86ef306aa0a12d4ba" UNIQUE ("bicicleta_id"), CONSTRAINT "UQ_c4729a1aebdc08ce212a83cbdd1" UNIQUE ("estacion_id", "numero"), CONSTRAINT "PK_d652f6e6fe4e346a16ed7c6d345" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "estaciones" ("id" uuid NOT NULL, "gestor_id" character varying NOT NULL, "nombre" character varying NOT NULL, "codigo_postal" character varying NOT NULL, "latitud" double precision NOT NULL, "longitud" double precision NOT NULL, "capacidad" integer NOT NULL, "estado" character varying NOT NULL, CONSTRAINT "PK_fe18ed12cd95a6b4302a9bfe498" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4bd68418ef97d3dac66861138e" ON "estaciones"  ("gestor_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "anclajes" ADD CONSTRAINT "FK_df693635cb83b4edba572d56535" FOREIGN KEY ("estacion_id") REFERENCES "estaciones"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "anclajes" DROP CONSTRAINT "FK_df693635cb83b4edba572d56535"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_4bd68418ef97d3dac66861138e"`,
    );
    await queryRunner.query(`DROP TABLE "estaciones"`);
    await queryRunner.query(`DROP TABLE "anclajes"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_ea73112243cc7c30322c9119bb"`,
    );
    await queryRunner.query(`DROP TABLE "bicicletas"`);
  }
}
