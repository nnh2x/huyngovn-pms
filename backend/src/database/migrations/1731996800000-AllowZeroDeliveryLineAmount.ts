import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Relaxes `CHK_pr_line_amount_pos` so delivery-charge lines may carry
 * a zero amount: the delivery fee often cannot be priced when the PR
 * is created, and such lines must not block creation with the generic
 * positive-amount rule. All other lines still require amount > 0.
 */
export class AllowZeroDeliveryLineAmount1731996800000 implements MigrationInterface {
  name = 'AllowZeroDeliveryLineAmount1731996800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisition_lines" DROP CONSTRAINT IF EXISTS "CHK_pr_line_amount_pos"`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_requisition_lines" ADD CONSTRAINT "CHK_pr_line_amount_pos" CHECK ("amount" > 0 OR "line_type" = 'delivery')`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisition_lines" DROP CONSTRAINT IF EXISTS "CHK_pr_line_amount_pos"`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_requisition_lines" ADD CONSTRAINT "CHK_pr_line_amount_pos" CHECK ("amount" > 0)`,
    );
  }
}
