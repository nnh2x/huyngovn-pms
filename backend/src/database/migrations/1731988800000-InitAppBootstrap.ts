import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitAppBootstrap1731988800000 implements MigrationInterface {
  name = 'InitAppBootstrap1731988800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "app_bootstrap" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "product_code" character varying(64) NOT NULL DEFAULT 'pms',
        "schema_version" character varying(32) NOT NULL DEFAULT '0.1.0',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_app_bootstrap" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      INSERT INTO "app_bootstrap" ("product_code", "schema_version")
      VALUES ('pms', '0.1.0')
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "app_bootstrap"`);
  }
}
