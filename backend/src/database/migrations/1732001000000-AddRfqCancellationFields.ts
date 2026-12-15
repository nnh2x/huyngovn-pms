import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Enterprise RFQ cancellation & rollback: persist who cancelled an RFQ,
 * why (reason code + internal remark + supplier-facing message), the
 * pre-cancellation status and the approval-workflow linkage. While a
 * cancellation approval is pending the event keeps its draft/sent
 * status (so PR allocations stay held) and mutations are locked via
 * `cancellation_approval_status = 'pending'`.
 *
 * Also allows the new `cancelled` award status: a draft (unapproved)
 * award is reversed when its RFQ is cancelled, while an approved award
 * blocks RFQ cancellation entirely.
 */
export class AddRfqCancellationFields1732001000000 implements MigrationInterface {
  name = 'AddRfqCancellationFields1732001000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "sourcing_events"
      ADD COLUMN "previous_status" character varying(16),
      ADD COLUMN "cancellation_reason_code" character varying(64),
      ADD COLUMN "cancellation_internal_remark" text,
      ADD COLUMN "cancellation_supplier_message" text,
      ADD COLUMN "cancellation_request_id" uuid,
      ADD COLUMN "cancellation_approval_instance_id" uuid,
      ADD COLUMN "cancellation_approval_status" character varying(24) NOT NULL DEFAULT 'none',
      ADD COLUMN "cancellation_requested_by_user_id" uuid,
      ADD COLUMN "cancellation_requested_at" TIMESTAMP WITH TIME ZONE,
      ADD COLUMN "cancellation_approved_by_user_id" uuid,
      ADD COLUMN "cancellation_approved_at" TIMESTAMP WITH TIME ZONE,
      ADD COLUMN "cancelled_by_user_id" uuid,
      ADD COLUMN "cancelled_at" TIMESTAMP WITH TIME ZONE
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "sourcing_events"."previous_status" IS 'Trạng thái nghiệp vụ của sự kiện tìm nguồn cung ngay trước khi bị hủy (draft/sent), phục vụ truy vết hủy RFQ.';
      COMMENT ON COLUMN "sourcing_events"."cancellation_reason_code" IS 'Mã lý do hủy RFQ do Buyer khai báo (VD: no_longer_needed, duplicate_request, incorrect_requirement).';
      COMMENT ON COLUMN "sourcing_events"."cancellation_internal_remark" IS 'Ghi chú hủy RFQ chỉ dùng nội bộ phía Buyer; không gửi cho nhà cung cấp.';
      COMMENT ON COLUMN "sourcing_events"."cancellation_supplier_message" IS 'Thông điệp hủy RFQ gửi cho nhà cung cấp (hiển thị trên Supplier Portal và trong thông báo).';
      COMMENT ON COLUMN "sourcing_events"."cancellation_request_id" IS 'Định danh yêu cầu hủy (approval instance khi qua phê duyệt, UUID sinh tại thời điểm hủy trực tiếp).';
      COMMENT ON COLUMN "sourcing_events"."cancellation_approval_instance_id" IS 'Phiên phê duyệt hủy RFQ (document type cancellation) khi cấu hình phê duyệt yêu cầu duyệt trước.';
      COMMENT ON COLUMN "sourcing_events"."cancellation_approval_status" IS 'Trạng thái phê duyệt yêu cầu hủy RFQ (none/pending/approved/rejected/withdrawn). Khi pending, RFQ giữ nguyên status và toàn bộ mutation bị khóa.';
      COMMENT ON COLUMN "sourcing_events"."cancellation_requested_by_user_id" IS 'Người gửi yêu cầu hủy RFQ.';
      COMMENT ON COLUMN "sourcing_events"."cancellation_requested_at" IS 'Thời điểm gửi yêu cầu hủy RFQ.';
      COMMENT ON COLUMN "sourcing_events"."cancellation_approved_by_user_id" IS 'Người phê duyệt cuối cùng yêu cầu hủy RFQ (khi qua Approval Workflow).';
      COMMENT ON COLUMN "sourcing_events"."cancellation_approved_at" IS 'Thời điểm yêu cầu hủy RFQ được phê duyệt hoàn tất.';
      COMMENT ON COLUMN "sourcing_events"."cancelled_by_user_id" IS 'Người thực hiện hủy RFQ (người yêu cầu khi hủy trực tiếp; người phê duyệt cuối khi qua workflow).';
      COMMENT ON COLUMN "sourcing_events"."cancelled_at" IS 'Thời điểm RFQ bị hủy chính thức.'
    `);
    await queryRunner.query(`
      ALTER TABLE "sourcing_event_awards"
      DROP CONSTRAINT IF EXISTS "CHK_sourcing_event_award_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "sourcing_event_awards"
      ADD CONSTRAINT "CHK_sourcing_event_award_status"
      CHECK (status IN ('draft', 'approved', 'cancelled'))
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "sourcing_event_awards" SET "status" = 'draft' WHERE "status" = 'cancelled'
    `);
    await queryRunner.query(`
      ALTER TABLE "sourcing_event_awards"
      DROP CONSTRAINT IF EXISTS "CHK_sourcing_event_award_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "sourcing_event_awards"
      ADD CONSTRAINT "CHK_sourcing_event_award_status"
      CHECK (status IN ('draft', 'approved'))
    `);
    await queryRunner.query(`
      ALTER TABLE "sourcing_events"
      DROP COLUMN "previous_status",
      DROP COLUMN "cancellation_reason_code",
      DROP COLUMN "cancellation_internal_remark",
      DROP COLUMN "cancellation_supplier_message",
      DROP COLUMN "cancellation_request_id",
      DROP COLUMN "cancellation_approval_instance_id",
      DROP COLUMN "cancellation_approval_status",
      DROP COLUMN "cancellation_requested_by_user_id",
      DROP COLUMN "cancellation_requested_at",
      DROP COLUMN "cancellation_approved_by_user_id",
      DROP COLUMN "cancellation_approved_at",
      DROP COLUMN "cancelled_by_user_id",
      DROP COLUMN "cancelled_at"
    `);
  }
}
