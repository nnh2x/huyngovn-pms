import { MigrationInterface, QueryRunner } from 'typeorm';

export class PurchaseOrderDateType1732005400000 implements MigrationInterface {
  name = 'PurchaseOrderDateType1732005400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" ADD COLUMN "po_date" date NOT NULL DEFAULT CURRENT_DATE`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" ADD COLUMN "po_type" varchar(16)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" DROP COLUMN "po_type"`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" DROP COLUMN "po_date"`,
    );
  }
}
