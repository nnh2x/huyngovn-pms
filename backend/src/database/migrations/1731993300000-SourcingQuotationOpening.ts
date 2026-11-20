import { MigrationInterface, QueryRunner } from 'typeorm';

export class SourcingQuotationOpening1731993300000 implements MigrationInterface {
  name = 'SourcingQuotationOpening1731993300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "sourcing_events"
      ADD COLUMN "quotations_opened_at" TIMESTAMP
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "sourcing_events"
      DROP COLUMN "quotations_opened_at"
    `);
  }
}
