import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds `line_type` (goods | service | delivery) to purchase requisition
 * lines. Delivery-charge lines (quantity fixed at 1) are kept separate
 * so delivery cost can be traced distinctly from goods/service cost,
 * and are excluded from sourcing/RFQ eligibility.
 */
export class AddPrLineType1731996300000 implements MigrationInterface {
  name = 'AddPrLineType1731996300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisition_lines" ADD COLUMN IF NOT EXISTS "line_type" character varying(16) NOT NULL DEFAULT 'goods'`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisition_lines"."line_type" IS 'Loại dòng yêu cầu: hàng hóa (goods), dịch vụ (service) hoặc phí giao hàng (delivery) — dòng delivery tách bạch chi phí giao hàng khỏi chi phí hàng hóa/dịch vụ khi truy vết và không đưa vào chào giá.';`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisition_lines" DROP COLUMN IF EXISTS "line_type"`,
    );
  }
}
