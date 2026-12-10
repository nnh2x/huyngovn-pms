import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds `delivery_fee_amount` to per-line delivery allocations: each
 * allocation (item x delivery point) carries its own delivery fee and
 * generates a separate delivery-charge line on the PR, replacing the
 * previous single total-fee line.
 */
export class AddDeliveryFeeAmountToPrAllocations1731996900000 implements MigrationInterface {
  name = 'AddDeliveryFeeAmountToPrAllocations1731996900000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisition_line_delivery_allocations" ADD COLUMN IF NOT EXISTS "delivery_fee_amount" decimal(18,2) NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisition_line_delivery_allocations"."delivery_fee_amount" IS 'Phí giao hàng cho phần số lượng này tại điểm giao (mỗi phân bổ item × điểm giao sinh một dòng phí giao hàng riêng trên PR).';`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisition_line_delivery_allocations" DROP COLUMN IF EXISTS "delivery_fee_amount"`,
    );
  }
}
