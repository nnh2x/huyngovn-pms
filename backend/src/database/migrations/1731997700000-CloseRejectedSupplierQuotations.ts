import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * When the buyer rejects a quotation it becomes `closed`: the
 * supplier can no longer revise it and must submit a brand-new
 * quotation (new document number) for the same invitation. The
 * per-invitation unique index therefore only covers active quotes
 * (`draft` / `submitted`); withdrawn and closed quotes are history.
 */
export class CloseRejectedSupplierQuotations1731997700000 implements MigrationInterface {
  name = 'CloseRejectedSupplierQuotations1731997700000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations"
      DROP CONSTRAINT IF EXISTS "CHK_supplier_quotation_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations"
      ADD CONSTRAINT "CHK_supplier_quotation_status"
      CHECK (status IN ('draft', 'submitted', 'withdrawn', 'closed'))
    `);
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_supplier_quotation_invitation"
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_supplier_quotations_active_invitation"
      ON "supplier_quotations" ("sourcing_event_supplier_invitation_id")
      WHERE "status" IN ('draft', 'submitted')
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "supplier_quotations"."status"
      IS 'Trạng thái xử lý hiện tại của báo giá nhà cung cấp (draft/submitted/withdrawn/closed; closed = bên mua đã từ chối và đóng báo giá, nhà cung cấp phải gửi báo giá mới).'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "supplier_quotations" SET "status" = 'withdrawn' WHERE "status" = 'closed'
    `);
    await queryRunner.query(`
      DROP INDEX IF EXISTS "UQ_supplier_quotations_active_invitation"
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "IDX_supplier_quotation_invitation"
      ON "supplier_quotations" ("sourcing_event_supplier_invitation_id")
    `);
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations"
      DROP CONSTRAINT IF EXISTS "CHK_supplier_quotation_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations"
      ADD CONSTRAINT "CHK_supplier_quotation_status"
      CHECK (status IN ('draft', 'submitted', 'withdrawn'))
    `);
  }
}
