import { MigrationInterface, QueryRunner } from 'typeorm';

export class PurchaseRequisitionExpiry1731995700000 implements MigrationInterface {
  name = 'PurchaseRequisitionExpiry1731995700000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" ADD COLUMN IF NOT EXISTS "expires_at" date`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" DROP COLUMN IF EXISTS "expires_at"`,
    );
  }
}
