import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds `delivery_location_id` to purchase requisitions: the specified
 * delivery warehouse/location recorded when the requester ticks
 * "require delivery at a specified point" on the create form. NULL
 * means no specific delivery point is required.
 */
export class AddPrDeliveryLocation1731996200000 implements MigrationInterface {
  name = 'AddPrDeliveryLocation1731996200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" ADD COLUMN IF NOT EXISTS "delivery_location_id" uuid`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."delivery_location_id" IS 'Kho giao được chỉ định khi yêu cầu giao hàng tại điểm chỉ định; trống khi không yêu cầu giao tại điểm chỉ định.';`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" DROP COLUMN IF EXISTS "delivery_location_id"`,
    );
  }
}
