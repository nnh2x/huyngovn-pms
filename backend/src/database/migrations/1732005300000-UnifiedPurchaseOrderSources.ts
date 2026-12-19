import { MigrationInterface, QueryRunner } from 'typeorm';

export class UnifiedPurchaseOrderSources1732005300000 implements MigrationInterface {
  name = 'UnifiedPurchaseOrderSources1732005300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" ADD COLUMN "source_type" varchar(8) NOT NULL DEFAULT 'rfq'`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" ADD COLUMN "source_purchase_requisition_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" ALTER COLUMN "purchase_order_generation_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" ALTER COLUMN "sourcing_event_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" ALTER COLUMN "award_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_generations" ADD COLUMN "source_type" varchar(8) NOT NULL DEFAULT 'rfq'`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_generations" ADD COLUMN "source_purchase_requisition_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_generations" ALTER COLUMN "sourcing_event_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_generations" ALTER COLUMN "award_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_lines" ALTER COLUMN "sourcing_event_line_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_lines" ALTER COLUMN "sourcing_event_award_line_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_lines" ALTER COLUMN "supplier_quotation_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_lines" ALTER COLUMN "supplier_quotation_line_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_po_source_pr" ON "purchase_orders" ("tenant_id", "source_purchase_requisition_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const [{ hasDirectOrders }] = await queryRunner.query(
      `SELECT EXISTS (SELECT 1 FROM "purchase_orders" WHERE "source_type" = 'pr') AS "hasDirectOrders"`,
    );
    if (hasDirectOrders)
      throw new Error('Cannot rollback while PR sourced purchase orders exist');
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_po_source_pr"`);
    await queryRunner.query(
      `ALTER TABLE "purchase_order_lines" ALTER COLUMN "sourcing_event_line_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_lines" ALTER COLUMN "sourcing_event_award_line_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_lines" ALTER COLUMN "supplier_quotation_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_lines" ALTER COLUMN "supplier_quotation_line_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_generations" ALTER COLUMN "sourcing_event_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_generations" ALTER COLUMN "award_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_generations" DROP COLUMN "source_purchase_requisition_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_generations" DROP COLUMN "source_type"`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" ALTER COLUMN "purchase_order_generation_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" ALTER COLUMN "sourcing_event_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" ALTER COLUMN "award_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" DROP COLUMN "source_purchase_requisition_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" DROP COLUMN "source_type"`,
    );
  }
}
