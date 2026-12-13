import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Quotation window start: suppliers may only create/update/submit/revise
 * quotations between response_start_at and response_deadline; outside
 * that window they can only view. Null start = no start restriction
 * (legacy events opened immediately).
 */
export class AddSourcingEventResponseStart1731999400000 implements MigrationInterface {
  name = 'AddSourcingEventResponseStart1731999400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE sourcing_events
        ADD COLUMN IF NOT EXISTS response_start_at timestamptz;
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN sourcing_events.response_start_at IS
        'Thời gian bắt đầu báo giá: Supplier chỉ được tạo/sửa/nộp báo giá từ thời điểm này đến response_deadline; ngoài khoảng này chỉ được xem.';
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE sourcing_events DROP COLUMN IF EXISTS response_start_at;
    `);
  }
}
