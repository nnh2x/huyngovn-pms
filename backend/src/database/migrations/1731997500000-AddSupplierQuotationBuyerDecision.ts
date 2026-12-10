import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the buyer's deal decision on a supplier quotation
 * (`accepted` / `rejected` with an optional note). The decision is
 * recorded per submitted revision and cleared when the supplier
 * resubmits a revised quotation. Every decision notifies the
 * supplier tenant (in-app inbox + outbox event).
 */
export class AddSupplierQuotationBuyerDecision1731997500000 implements MigrationInterface {
  name = 'AddSupplierQuotationBuyerDecision1731997500000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations"
      ADD COLUMN IF NOT EXISTS "buyer_decision" character varying(16),
      ADD COLUMN IF NOT EXISTS "buyer_decision_note" character varying(1000),
      ADD COLUMN IF NOT EXISTS "buyer_decision_at" TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS "buyer_decision_by_user_id" uuid
    `);
    const comments: Array<[string, string]> = [
      [
        'buyer_decision',
        'Quyết định deal giá của bên mua trên báo giá: accepted (chấp nhận) hoặc rejected (từ chối); để trống khi chưa xử lý.',
      ],
      [
        'buyer_decision_note',
        'Ghi chú kèm quyết định deal giá của bên mua (ví dụ yêu cầu giảm giá), gửi kèm thông báo cho nhà cung cấp.',
      ],
      [
        'buyer_decision_at',
        'Thời điểm bên mua ra quyết định chấp nhận/từ chối báo giá.',
      ],
      [
        'buyer_decision_by_user_id',
        'Định danh người dùng bên mua ra quyết định chấp nhận/từ chối báo giá.',
      ],
    ];
    for (const [column, comment] of comments) {
      await queryRunner.query(
        `COMMENT ON COLUMN "supplier_quotations"."${column}" IS '${comment}';`,
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations"
      DROP COLUMN IF EXISTS "buyer_decision_by_user_id",
      DROP COLUMN IF EXISTS "buyer_decision_at",
      DROP COLUMN IF EXISTS "buyer_decision_note",
      DROP COLUMN IF EXISTS "buyer_decision"
    `);
  }
}
