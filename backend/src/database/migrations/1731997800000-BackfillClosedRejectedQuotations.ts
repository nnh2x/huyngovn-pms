import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Backfill: quotations the buyer already rejected before the
 * `closed` status existed become closed, so the supplier side is
 * consistently read-only for them and a fresh quotation can be
 * submitted for the same invitation.
 */
export class BackfillClosedRejectedQuotations1731997800000
  implements MigrationInterface
{
  name = 'BackfillClosedRejectedQuotations1731997800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "supplier_quotations"
      SET "status" = 'closed'
      WHERE "buyer_decision" = 'rejected' AND "status" = 'submitted'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "supplier_quotations"
      SET "status" = 'submitted'
      WHERE "buyer_decision" = 'rejected' AND "status" = 'closed'
    `);
  }
}
