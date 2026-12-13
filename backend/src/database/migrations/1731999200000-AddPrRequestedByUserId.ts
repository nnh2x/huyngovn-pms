import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds requested_by_user_id to purchase_requisitions so the PR list can
 * display/filter by requester (người yêu cầu) independently from the
 * creator (người tạo, created_by_user_id). Existing rows are backfilled
 * with created_by_user_id, which previously doubled as the requester.
 */
export class AddPrRequestedByUserId1731999200000 implements MigrationInterface {
  name = 'AddPrRequestedByUserId1731999200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE purchase_requisitions
        ADD COLUMN IF NOT EXISTS requested_by_user_id uuid;
    `);
    await queryRunner.query(`
      UPDATE purchase_requisitions
        SET requested_by_user_id = created_by_user_id
        WHERE requested_by_user_id IS NULL;
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN purchase_requisitions.requested_by_user_id IS
        'Người yêu cầu mua hàng (requester) của chứng từ; có thể khác người tạo khi tạo hộ. Danh sách PR lọc/hiển thị theo người yêu cầu và người tạo tách bạch.';
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE purchase_requisitions DROP COLUMN IF EXISTS requested_by_user_id;
    `);
  }
}
