import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds buyer price-negotiation rounds on supplier quotations:
 * `supplier_quotation_negotiations` (target unit price per quoted
 * line) plus per-delivery-point target shipping fees in
 * `supplier_quotation_negotiation_delivery_fees`. Every round
 * notifies the supplier tenant.
 */
export class AddSupplierQuotationNegotiations1731997600000 implements MigrationInterface {
  name = 'AddSupplierQuotationNegotiations1731997600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "supplier_quotation_negotiations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "supplier_quotation_id" uuid NOT NULL,
        "sourcing_event_line_id" uuid NOT NULL,
        "target_unit_price" decimal(18,2),
        "note" character varying(1000),
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_quotation_negotiations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sq_negotiations_quotation"
          FOREIGN KEY ("supplier_quotation_id") REFERENCES "supplier_quotations"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_sq_negotiations_quote_created"
      ON "supplier_quotation_negotiations" ("supplier_quotation_id", "created_at")
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "supplier_quotation_negotiation_delivery_fees" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "negotiation_id" uuid NOT NULL,
        "delivery_location_id" uuid NOT NULL,
        "delivery_location_code" character varying(64),
        "delivery_location_name" character varying(255),
        "delivery_address" character varying(512),
        "quantity" decimal(18,4) NOT NULL,
        "current_fee_amount" decimal(18,2),
        "target_fee_amount" decimal(18,2) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_quotation_negotiation_delivery_fees" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sq_negotiation_fees_negotiation"
          FOREIGN KEY ("negotiation_id") REFERENCES "supplier_quotation_negotiations"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_sq_negotiation_fees_location"
          FOREIGN KEY ("delivery_location_id") REFERENCES "delivery_locations"("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_sq_negotiation_fees_negotiation_location"
      ON "supplier_quotation_negotiation_delivery_fees" ("negotiation_id", "delivery_location_id")
    `);
    const comments: Array<[string, string]> = [
      [
        'supplier_quotation_negotiations.tenant_id',
        'Tenant sở hữu (bên mua) của vòng đàm phán giá.',
      ],
      [
        'supplier_quotation_negotiations.supplier_quotation_id',
        'Định danh báo giá được đàm phán.',
      ],
      [
        'supplier_quotation_negotiations.sourcing_event_line_id',
        'Định danh dòng sự kiện tìm nguồn được đàm phán (đơn giá/điểm giao).',
      ],
      [
        'supplier_quotation_negotiations.target_unit_price',
        'Đơn giá mục tiêu bên mua đề xuất cho dòng hàng; để trống khi chỉ đàm phán phí vận chuyển.',
      ],
      [
        'supplier_quotation_negotiations.note',
        'Ghi chú đàm phán của bên mua gửi kèm đề xuất giá.',
      ],
      [
        'supplier_quotation_negotiations.created_by_user_id',
        'Định danh người dùng bên mua tạo đề xuất đàm phán.',
      ],
      [
        'supplier_quotation_negotiation_delivery_fees.tenant_id',
        'Tenant sở hữu (bên mua) của phí vận chuyển mục tiêu.',
      ],
      [
        'supplier_quotation_negotiation_delivery_fees.negotiation_id',
        'Định danh vòng đàm phán chứa dòng phí vận chuyển mục tiêu này.',
      ],
      [
        'supplier_quotation_negotiation_delivery_fees.delivery_location_id',
        'Định danh điểm giao hàng được đề xuất phí vận chuyển mục tiêu.',
      ],
      [
        'supplier_quotation_negotiation_delivery_fees.delivery_location_code',
        'Snapshot mã điểm giao tại thời điểm đàm phán.',
      ],
      [
        'supplier_quotation_negotiation_delivery_fees.delivery_location_name',
        'Snapshot tên điểm giao tại thời điểm đàm phán.',
      ],
      [
        'supplier_quotation_negotiation_delivery_fees.delivery_address',
        'Snapshot địa chỉ điểm giao tại thời điểm đàm phán.',
      ],
      [
        'supplier_quotation_negotiation_delivery_fees.quantity',
        'Số lượng của phân bổ được giao tại điểm giao này (snapshot từ phân bổ của PR).',
      ],
      [
        'supplier_quotation_negotiation_delivery_fees.current_fee_amount',
        'Phí vận chuyển nhà cung cấp đang báo cho điểm giao này tại thời điểm đàm phán.',
      ],
      [
        'supplier_quotation_negotiation_delivery_fees.target_fee_amount',
        'Phí vận chuyển mục tiêu bên mua đề xuất cho điểm giao này.',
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
      `DROP TABLE IF EXISTS "supplier_quotation_negotiation_delivery_fees"`,
    );
    await queryRunner.query(
      `DROP TABLE IF EXISTS "supplier_quotation_negotiations"`,
    );
  }
}
