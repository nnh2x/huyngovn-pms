import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds supplier responses to buyer negotiation rounds:
 * `supplier_quotation_negotiation_responses` (accept target or
 * counter unit price, per quoted line) plus per-delivery-point
 * counter/target fee detail. Together with the buyer rounds this
 * is the recorded negotiation history shown on both portals.
 */
export class AddSupplierNegotiationResponses1731997900000 implements MigrationInterface {
  name = 'AddSupplierNegotiationResponses1731997900000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "supplier_quotation_negotiation_responses" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "negotiation_id" uuid NOT NULL,
        "supplier_quotation_id" uuid NOT NULL,
        "sourcing_event_line_id" uuid NOT NULL,
        "accepted_target" boolean NOT NULL DEFAULT false,
        "counter_unit_price" decimal(18,2),
        "note" character varying(1000),
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_quotation_negotiation_responses" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sq_negotiation_responses_negotiation"
          FOREIGN KEY ("negotiation_id") REFERENCES "supplier_quotation_negotiations"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_sq_negotiation_responses_negotiation"
      ON "supplier_quotation_negotiation_responses" ("negotiation_id")
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "supplier_quotation_negotiation_response_delivery_fees" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "response_id" uuid NOT NULL,
        "delivery_location_id" uuid NOT NULL,
        "delivery_location_code" character varying(64),
        "delivery_location_name" character varying(255),
        "delivery_address" character varying(512),
        "quantity" decimal(18,4) NOT NULL,
        "target_fee_amount" decimal(18,2),
        "counter_fee_amount" decimal(18,2),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_quotation_negotiation_response_delivery_fees" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sq_negotiation_response_fees_response"
          FOREIGN KEY ("response_id") REFERENCES "supplier_quotation_negotiation_responses"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_sq_negotiation_response_fees_location"
          FOREIGN KEY ("delivery_location_id") REFERENCES "delivery_locations"("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_sq_negotiation_response_fees_response_location"
      ON "supplier_quotation_negotiation_response_delivery_fees" ("response_id", "delivery_location_id")
    `);
    const comments: Array<[string, string]> = [
      [
        'supplier_quotation_negotiation_responses.tenant_id',
        'Tenant sở hữu (nhà cung cấp) của phản hồi đàm phán.',
      ],
      [
        'supplier_quotation_negotiation_responses.negotiation_id',
        'Định danh vòng đàm phán của bên mua được phản hồi.',
      ],
      [
        'supplier_quotation_negotiation_responses.supplier_quotation_id',
        'Định danh báo giá chứa dòng hàng được phản hồi đàm phán.',
      ],
      [
        'supplier_quotation_negotiation_responses.sourcing_event_line_id',
        'Định danh dòng sự kiện tìm nguồn được phản hồi đàm phán.',
      ],
      [
        'supplier_quotation_negotiation_responses.accepted_target',
        'Nhà cung cấp chấp nhận toàn bộ giá mục tiêu bên mua đề xuất cho dòng hàng này (đơn giá và phí vận chuyển).',
      ],
      [
        'supplier_quotation_negotiation_responses.counter_unit_price',
        'Đơn giá phản đề xuất của nhà cung cấp; để trống khi chấp nhận giá mục tiêu hoặc chỉ phản đề xuất phí vận chuyển.',
      ],
      [
        'supplier_quotation_negotiation_responses.note',
        'Ghi chú phản hồi đàm phán của nhà cung cấp gửi bên mua.',
      ],
      [
        'supplier_quotation_negotiation_responses.created_by_user_id',
        'Định danh người dùng nhà cung cấp tạo phản hồi đàm phán.',
      ],
      [
        'supplier_quotation_negotiation_response_delivery_fees.tenant_id',
        'Tenant sở hữu (nhà cung cấp) của dòng phí vận chuyển phản hồi.',
      ],
      [
        'supplier_quotation_negotiation_response_delivery_fees.response_id',
        'Định danh phản hồi đàm phán chứa dòng phí vận chuyển này.',
      ],
      [
        'supplier_quotation_negotiation_response_delivery_fees.delivery_location_id',
        'Định danh điểm giao hàng được phản hồi phí vận chuyển.',
      ],
      [
        'supplier_quotation_negotiation_response_delivery_fees.delivery_location_code',
        'Snapshot mã điểm giao tại thời điểm phản hồi đàm phán.',
      ],
      [
        'supplier_quotation_negotiation_response_delivery_fees.delivery_location_name',
        'Snapshot tên điểm giao tại thời điểm phản hồi đàm phán.',
      ],
      [
        'supplier_quotation_negotiation_response_delivery_fees.delivery_address',
        'Snapshot địa chỉ điểm giao tại thời điểm phản hồi đàm phán.',
      ],
      [
        'supplier_quotation_negotiation_response_delivery_fees.quantity',
        'Số lượng của phân bổ được giao tại điểm giao này (snapshot từ phân bổ của PR).',
      ],
      [
        'supplier_quotation_negotiation_response_delivery_fees.target_fee_amount',
        'Phí vận chuyển mục tiêu bên mua đề xuất cho điểm giao này; để trống nếu bên mua không đề xuất phí cho điểm này.',
      ],
      [
        'supplier_quotation_negotiation_response_delivery_fees.counter_fee_amount',
        'Phí vận chuyển phản đề xuất của nhà cung cấp; để trống khi chấp nhận phí mục tiêu của bên mua.',
      ],
    ];
    for (const [tableColumn, comment] of comments) {
      const [table, column] = tableColumn.split('.');
      await queryRunner.query(
        `COMMENT ON COLUMN "${table}"."${column}" IS '${comment}';`,
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS "supplier_quotation_negotiation_response_delivery_fees"`,
    );
    await queryRunner.query(
      `DROP TABLE IF EXISTS "supplier_quotation_negotiation_responses"`,
    );
  }
}
