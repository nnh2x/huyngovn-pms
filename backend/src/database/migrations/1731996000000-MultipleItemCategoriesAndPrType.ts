import { MigrationInterface, QueryRunner } from 'typeorm';

export class MultipleItemCategoriesAndPrType1731996000000 implements MigrationInterface {
  name = 'MultipleItemCategoriesAndPrType1731996000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" ADD COLUMN IF NOT EXISTS "requisition_type" varchar(16) NOT NULL DEFAULT 'goods'`,
    );
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "item_master_categories" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "item_master_id" uuid NOT NULL, "category_id" uuid NOT NULL, CONSTRAINT "PK_item_master_categories" PRIMARY KEY ("id"), CONSTRAINT "FK_item_master_categories_item" FOREIGN KEY ("item_master_id") REFERENCES "item_masters"("id") ON DELETE CASCADE, CONSTRAINT "FK_item_master_categories_category" FOREIGN KEY ("category_id") REFERENCES "item_categories"("id") ON DELETE CASCADE)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_item_master_categories_item_category" ON "item_master_categories" ("item_master_id", "category_id")`,
    );
    await queryRunner.query(
      `INSERT INTO "item_master_categories" ("item_master_id", "category_id") SELECT "id", "category_id" FROM "item_masters" WHERE "category_id" IS NOT NULL ON CONFLICT DO NOTHING`,
    );
    // Column comments that 1731995900000 could not apply on a fresh database
    // (it ran before this migration created the table/column).
    await queryRunner.query(
      `COMMENT ON COLUMN "item_master_categories"."id" IS 'Định danh duy nhất của một quan hệ hàng hóa – nhóm hàng.'`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "item_master_categories"."item_master_id" IS 'Định danh hàng hóa trong danh mục được xếp vào nhóm hàng.'`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "item_master_categories"."category_id" IS 'Định danh nhóm hàng mà hàng hóa thuộc về.'`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."requisition_type" IS 'Loại yêu cầu mua hàng: hàng hóa (goods), dịch vụ (service) hoặc hỗn hợp cả hai (mixed).'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "item_master_categories"`);
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" DROP COLUMN IF EXISTS "requisition_type"`,
    );
  }
}
