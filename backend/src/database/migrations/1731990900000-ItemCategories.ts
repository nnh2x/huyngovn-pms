import { MigrationInterface, QueryRunner } from 'typeorm';

export class ItemCategories1731990900000 implements MigrationInterface {
  name = 'ItemCategories1731990900000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "item_categories" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "code" character varying(64) NOT NULL,
        "name" character varying(255) NOT NULL,
        "parent_id" uuid,
        "status" character varying(16) NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_item_categories" PRIMARY KEY ("id"),
        CONSTRAINT "FK_item_categories_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_item_categories_parent" FOREIGN KEY ("parent_id")
          REFERENCES "item_categories"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_item_category_status" CHECK (status IN ('active', 'inactive'))
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_item_categories_tenant_code" ON "item_categories" ("tenant_id", "code")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_item_categories_tenant" ON "item_categories" ("tenant_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "item_categories"`);
  }
}
