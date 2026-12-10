import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds `supplier_quotation_line_delivery_fees`: the delivery fee a
 * supplier quotes per allocation (goods line x delivery point).
 * PRs only flag the delivery requirement and carry the per-point
 * allocations; the money amounts are entered here, at quotation time.
 */
export class AddSupplierQuotationDeliveryFees1731997400000 implements MigrationInterface {
  name = 'AddSupplierQuotationDeliveryFees1731997400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "supplier_quotation_line_delivery_fees" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "supplier_quotation_line_id" uuid NOT NULL,
        "delivery_location_id" uuid NOT NULL,
        "delivery_location_code" character varying(64),
        "delivery_location_name" character varying(255),
        "delivery_address" character varying(512),
        "quantity" decimal(18,4) NOT NULL,
        "fee_amount" decimal(18,2) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_quotation_line_delivery_fees" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sq_delivery_fees_line"
          FOREIGN KEY ("supplier_quotation_line_id") REFERENCES "supplier_quotation_lines"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_sq_delivery_fees_location"
          FOREIGN KEY ("delivery_location_id") REFERENCES "delivery_locations"("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_sq_delivery_fees_line_location"
      ON "supplier_quotation_line_delivery_fees" ("supplier_quotation_line_id", "delivery_location_id")
    `);
    const comments: Array<[string, string]> = [
      [
        'tenant_id',
        'Tenant sở hữu và phân vùng dữ liệu của phí giao hàng theo điểm giao.',
      ],
      [
        'supplier_quotation_line_id',
        'Định danh dòng báo giá được tính phí giao hàng.',
      ],
      [
        'delivery_location_id',
        'Định danh điểm giao hàng nhận phần phí giao này.',
      ],
      [
        'delivery_location_code',
        'Snapshot mã điểm giao tại thời điểm ghi nhận báo giá.',
      ],
      [
        'delivery_location_name',
        'Snapshot tên điểm giao tại thời điểm ghi nhận báo giá.',
      ],
      [
        'delivery_address',
        'Snapshot địa chỉ điểm giao tại thời điểm ghi nhận báo giá.',
      ],
      [
        'quantity',
        'Số lượng của phân bổ được giao tại điểm giao này (snapshot từ phân bổ của PR).',
      ],
      [
        'fee_amount',
        'Phí giao hàng nhà cung cấp báo cho phần số lượng tại điểm giao này.',
      ],
      ['created_at', 'Thời điểm ghi nhận phí giao hàng theo điểm giao.'],
      [
        'updated_at',
        'Thời điểm cập nhật phí giao hàng theo điểm giao gần nhất.',
      ],
    ];
    for (const [column, comment] of comments) {
      await queryRunner.query(
        `COMMENT ON COLUMN "supplier_quotation_line_delivery_fees"."${column}" IS '${comment}';`,
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS "supplier_quotation_line_delivery_fees"`,
    );
  }
}
