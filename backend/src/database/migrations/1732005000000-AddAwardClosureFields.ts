import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Supplier selection / award / RFQ closure (backend/tasks/rfq_supplier.md):
 * - sourcing_events.closed_at/closed_by/closed_award (RFQ closure audit;
 *   status stays a plain varchar, 'closed' is a new lifecycle value).
 * - sourcing_event_awards.strategy + recommendation_method (how the
 *   allocation was produced; manual selections keep the per-line reason).
 * - sourcing_event_award_lines.selection_reason + price snapshots frozen
 *   at draft-save/approve time so PO generation never reads a quotation
 *   price that changed after the award was approved.
 * All columns nullable: existing awards/rows remain valid untouched.
 */
export class AddAwardClosureFields1732005000000 implements MigrationInterface {
  name = 'AddAwardClosureFields1732005000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "sourcing_events"
      ADD COLUMN "closed_at" TIMESTAMP WITH TIME ZONE,
      ADD COLUMN "closed_by_user_id" uuid,
      ADD COLUMN "closed_award_id" uuid
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "sourcing_events"."closed_at" IS 'Thời điểm Buyer đóng RFQ sau khi award đã duyệt và PO đã tạo đủ.';
      COMMENT ON COLUMN "sourcing_events"."closed_by_user_id" IS 'Người dùng đóng RFQ.';
      COMMENT ON COLUMN "sourcing_events"."closed_award_id" IS 'Quyết định trao thầu đã duyệt gắn với lần đóng RFQ này.';
    `);
    await queryRunner.query(`
      ALTER TABLE "sourcing_event_awards"
      ADD COLUMN "strategy" character varying(32),
      ADD COLUMN "recommendation_method" character varying(32)
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "sourcing_event_awards"."strategy" IS 'Chiến lược award: single_supplier (một NCC thắng toàn bộ) hoặc item_level (chọn NCC theo từng item).';
      COMMENT ON COLUMN "sourcing_event_awards"."recommendation_method" IS 'Phương pháp khuyến nghị tạo nên allocation: lowest_evaluated_cost, weighted_score, price_fallback hoặc manual.';
    `);
    await queryRunner.query(`
      ALTER TABLE "sourcing_event_award_lines"
      ADD COLUMN "selection_reason" character varying(512),
      ADD COLUMN "unit_price_snapshot" numeric(18,2),
      ADD COLUMN "tax_amount_snapshot" numeric(18,2),
      ADD COLUMN "awarded_quantity" numeric(18,4),
      ADD COLUMN "lead_time_days_snapshot" integer,
      ADD COLUMN "quotation_revision_number" integer
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "sourcing_event_award_lines"."selection_reason" IS 'Lý do Buyer chọn NCC cho dòng này, bắt buộc khi lựa chọn khác khuyến nghị hệ thống (override).';
      COMMENT ON COLUMN "sourcing_event_award_lines"."unit_price_snapshot" IS 'Snapshot đơn giá tại thời điểm lưu draft/duyệt award; PO dùng snapshot này thay vì giá sống trên quotation.';
      COMMENT ON COLUMN "sourcing_event_award_lines"."tax_amount_snapshot" IS 'Snapshot tiền thuế của dòng báo giá tại thời điểm lưu award.';
      COMMENT ON COLUMN "sourcing_event_award_lines"."awarded_quantity" IS 'Snapshot số lượng của dòng báo giá tại thời điểm lưu award.';
      COMMENT ON COLUMN "sourcing_event_award_lines"."lead_time_days_snapshot" IS 'Snapshot số ngày giao hàng của quotation tại thời điểm lưu award.';
      COMMENT ON COLUMN "sourcing_event_award_lines"."quotation_revision_number" IS 'Snapshot revision của quotation tại thời điểm lưu award.';
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "sourcing_event_award_lines"
      DROP COLUMN IF EXISTS "quotation_revision_number",
      DROP COLUMN IF EXISTS "lead_time_days_snapshot",
      DROP COLUMN IF EXISTS "awarded_quantity",
      DROP COLUMN IF EXISTS "tax_amount_snapshot",
      DROP COLUMN IF EXISTS "unit_price_snapshot",
      DROP COLUMN IF EXISTS "selection_reason"
    `);
    await queryRunner.query(`
      ALTER TABLE "sourcing_event_awards"
      DROP COLUMN IF EXISTS "recommendation_method",
      DROP COLUMN IF EXISTS "strategy"
    `);
    await queryRunner.query(`
      ALTER TABLE "sourcing_events"
      DROP COLUMN IF EXISTS "closed_award_id",
      DROP COLUMN IF EXISTS "closed_by_user_id",
      DROP COLUMN IF EXISTS "closed_at"
    `);
  }
}
