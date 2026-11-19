import { MigrationInterface, QueryRunner } from 'typeorm';

export class ItemMaster1731991000000 implements MigrationInterface {
  name = 'ItemMaster1731991000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "item_masters" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "item_code" character varying(64) NOT NULL,
        "name" character varying(255) NOT NULL,
        "item_type" character varying(16) NOT NULL DEFAULT 'goods',
        "category_id" uuid,
        "default_uom_code" character varying(32),
        "technical_specs" jsonb,
        "default_tax_rate" numeric(5,2),
        "non_catalog_request" boolean NOT NULL DEFAULT false,
        "status" character varying(16) NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_item_masters" PRIMARY KEY ("id"),
        CONSTRAINT "FK_item_masters_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_item_masters_category" FOREIGN KEY ("category_id")
          REFERENCES "item_categories"("id") ON DELETE SET NULL,
        CONSTRAINT "CHK_item_master_type" CHECK (item_type IN ('goods', 'service')),
        CONSTRAINT "CHK_item_master_status" CHECK (status IN ('active', 'inactive'))
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_item_masters_tenant_code" ON "item_masters" ("tenant_id", "item_code")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_item_masters_tenant" ON "item_masters" ("tenant_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "item_masters"`);
  }
}
