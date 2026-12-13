import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Supplier-declared needed-by date per quotation line: when quoting, the
 * supplier must declare/confirm the needed-by date for every line
 * (drafts may leave it empty; submit is blocked until all lines have it).
 * Snapshotted onto quotation version lines at submit time.
 */
export class AddQuotationLineNeededByDate1731999300000 implements MigrationInterface {
  name = 'AddQuotationLineNeededByDate1731999300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE supplier_quotation_lines
        ADD COLUMN IF NOT EXISTS needed_by_date date;
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN supplier_quotation_lines.needed_by_date IS
        'Ngày cần hàng do Supplier khai báo/xác nhận cho dòng báo giá khi chào giá; bắt buộc trước khi nộp báo giá.';
    `);
    await queryRunner.query(`
      ALTER TABLE supplier_quotation_version_lines
        ADD COLUMN IF NOT EXISTS needed_by_date date;
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN supplier_quotation_version_lines.needed_by_date IS
        'Ngày cần hàng do Supplier khai báo cho dòng báo giá, chốt tại thời điểm nộp phiên bản báo giá.';
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE supplier_quotation_lines DROP COLUMN IF EXISTS needed_by_date;
    `);
    await queryRunner.query(`
      ALTER TABLE supplier_quotation_version_lines DROP COLUMN IF EXISTS needed_by_date;
    `);
  }
}
