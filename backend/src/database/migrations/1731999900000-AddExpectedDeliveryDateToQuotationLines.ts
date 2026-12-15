import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddExpectedDeliveryDateToQuotationLines1731999900000 implements MigrationInterface {
  name = 'AddExpectedDeliveryDateToQuotationLines1731999900000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "supplier_quotation_lines"
      ADD COLUMN "expected_delivery_date" date
    `);
    await queryRunner.query(`
      ALTER TABLE "supplier_quotation_version_lines"
      ADD COLUMN "expected_delivery_date" date
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "supplier_quotation_version_lines"
      DROP COLUMN "expected_delivery_date"
    `);
    await queryRunner.query(`
      ALTER TABLE "supplier_quotation_lines"
      DROP COLUMN "expected_delivery_date"
    `);
  }
}
