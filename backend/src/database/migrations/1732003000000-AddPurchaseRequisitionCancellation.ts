import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * PR cancellation & rollback: persist who cancelled a purchase
 * requisition, why (reason code + internal remark + supplier-facing
 * message), scope (full/partial) and the approval linkage. Cancelled
 * quantities live per PR line so partially cancelled demand stays out
 * of RFQ eligibility while the remaining quantity stays sourceable.
 * While a cancellation approval is pending the PR keeps its status
 * (budget stays reserved) and sourcing/mutations are locked.
 */
export class AddPurchaseRequisitionCancellation1732003000000 implements MigrationInterface {
  name = 'AddPurchaseRequisitionCancellation1732003000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "purchase_requisitions"
      ADD COLUMN "previous_status" character varying(16),
      ADD COLUMN "cancellation_scope" character varying(16),
      ADD COLUMN "cancellation_reason_code" character varying(64),
      ADD COLUMN "cancellation_remark" text,
      ADD COLUMN "cancellation_supplier_message" text,
      ADD COLUMN "cancellation_request_id" uuid,
      ADD COLUMN "cancellation_approval_instance_id" uuid,
      ADD COLUMN "cancellation_approval_status" character varying(24) NOT NULL DEFAULT 'none',
      ADD COLUMN "cancellation_selections" text,
      ADD COLUMN "cancellation_requested_by_user_id" uuid,
      ADD COLUMN "cancellation_requested_at" TIMESTAMP WITH TIME ZONE,
      ADD COLUMN "cancellation_approved_by_user_id" uuid,
      ADD COLUMN "cancellation_approved_at" TIMESTAMP WITH TIME ZONE,
      ADD COLUMN "cancelled_by_user_id" uuid,
      ADD COLUMN "cancelled_at" TIMESTAMP WITH TIME ZONE
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "purchase_requisitions"."previous_status" IS 'Trạng thái PR ngay trước khi bị hủy, phục vụ truy vết hủy PR.';
      COMMENT ON COLUMN "purchase_requisitions"."cancellation_scope" IS 'Phạm vi hủy PR (full = toàn bộ nhu cầu đủ điều kiện, partial = theo từng dòng/số lượng chọn).';
      COMMENT ON COLUMN "purchase_requisitions"."cancellation_reason_code" IS 'Mã lý do hủy PR do Buyer khai báo (VD: demand_cancelled, duplicate_request, incorrect_information).';
      COMMENT ON COLUMN "purchase_requisitions"."cancellation_remark" IS 'Ghi chú hủy PR chỉ dùng nội bộ phía Buyer; không gửi cho nhà cung cấp.';
      COMMENT ON COLUMN "purchase_requisitions"."cancellation_supplier_message" IS 'Thông điệp hủy PR gửi cho nhà cung cấp khi RFQ liên quan bị ảnh hưởng.';
      COMMENT ON COLUMN "purchase_requisitions"."cancellation_request_id" IS 'Định danh yêu cầu hủy (approval instance khi qua phê duyệt, UUID sinh tại thời điểm hủy trực tiếp).';
      COMMENT ON COLUMN "purchase_requisitions"."cancellation_approval_instance_id" IS 'Phiên phê duyệt hủy PR (document type cancellation) khi cấu hình phê duyệt yêu cầu duyệt trước.';
      COMMENT ON COLUMN "purchase_requisitions"."cancellation_approval_status" IS 'Trạng thái phê duyệt yêu cầu hủy PR (none/pending/approved/rejected/withdrawn). Khi pending, PR bị khóa tạo RFQ/PO và sửa đổi.';
      COMMENT ON COLUMN "purchase_requisitions"."cancellation_selections" IS 'Các dòng PR được chọn hủy một phần kèm số lượng, lưu trong lúc chờ phê duyệt hủy.';
      COMMENT ON COLUMN "purchase_requisitions"."cancellation_requested_by_user_id" IS 'Người gửi yêu cầu hủy PR.';
      COMMENT ON COLUMN "purchase_requisitions"."cancellation_requested_at" IS 'Thời điểm gửi yêu cầu hủy PR.';
      COMMENT ON COLUMN "purchase_requisitions"."cancellation_approved_by_user_id" IS 'Người phê duyệt cuối cùng yêu cầu hủy PR (khi qua Approval Workflow).';
      COMMENT ON COLUMN "purchase_requisitions"."cancellation_approved_at" IS 'Thời điểm yêu cầu hủy PR được phê duyệt hoàn tất.';
      COMMENT ON COLUMN "purchase_requisitions"."cancelled_by_user_id" IS 'Người thực hiện hủy PR (người yêu cầu khi hủy trực tiếp; người phê duyệt cuối khi qua workflow).';
      COMMENT ON COLUMN "purchase_requisitions"."cancelled_at" IS 'Thời điểm PR bị hủy chính thức.'
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_requisition_lines"
      ADD COLUMN "cancelled_quantity" numeric(18,4) NOT NULL DEFAULT 0,
      ADD COLUMN "cancelled_amount" numeric(18,2) NOT NULL DEFAULT 0
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "purchase_requisition_lines"."cancelled_quantity" IS 'Số lượng đã bị hủy theo nghiệp vụ hủy PR (không quay lại danh sách có thể tạo RFQ).';
      COMMENT ON COLUMN "purchase_requisition_lines"."cancelled_amount" IS 'Giá trị tiền tương ứng số lượng đã hủy trên dòng PR.'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "purchase_requisition_lines"
      DROP COLUMN "cancelled_quantity",
      DROP COLUMN "cancelled_amount"
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_requisitions"
      DROP COLUMN "previous_status",
      DROP COLUMN "cancellation_scope",
      DROP COLUMN "cancellation_reason_code",
      DROP COLUMN "cancellation_remark",
      DROP COLUMN "cancellation_supplier_message",
      DROP COLUMN "cancellation_request_id",
      DROP COLUMN "cancellation_approval_instance_id",
      DROP COLUMN "cancellation_approval_status",
      DROP COLUMN "cancellation_selections",
      DROP COLUMN "cancellation_requested_by_user_id",
      DROP COLUMN "cancellation_requested_at",
      DROP COLUMN "cancellation_approved_by_user_id",
      DROP COLUMN "cancellation_approved_at",
      DROP COLUMN "cancelled_by_user_id",
      DROP COLUMN "cancelled_at"
    `);
  }
}
