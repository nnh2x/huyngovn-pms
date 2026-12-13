import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Drops the write-only projection columns `master_data_ref` and
 * `semantic_role` from information_template_fields. The full field config
 * (including masterDataRef/semanticRole/scoring when present) remains in
 * the `config` JSONB column and in template version schemas, which are
 * the actual source of truth read by the engine — nothing read these two
 * relational columns. The Builder no longer exposes a scoring/semantics
 * cluster either.
 */
export class DropInformationTemplateFieldProjectionColumns1731998800000 implements MigrationInterface {
  name = 'DropInformationTemplateFieldProjectionColumns1731998800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE information_template_fields DROP COLUMN IF EXISTS master_data_ref`,
    );
    await queryRunner.query(
      `ALTER TABLE information_template_fields DROP COLUMN IF EXISTS semantic_role`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE information_template_fields ADD COLUMN IF NOT EXISTS master_data_ref varchar(32)`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "information_template_fields"."master_data_ref" IS 'Tham chiếu master data cho field chọn (item, supplier, user, department, org_unit, cost_center).'`,
    );
    await queryRunner.query(
      `ALTER TABLE information_template_fields ADD COLUMN IF NOT EXISTS semantic_role varchar(32)`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "information_template_fields"."semantic_role" IS 'Vai trò nghiệp vụ cho tổng hợp (itemId, quantity, expectedDate…) nếu ánh xạ ở cấp field.'`,
    );
  }
}
