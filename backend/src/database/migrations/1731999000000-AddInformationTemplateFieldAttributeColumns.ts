import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Promotes the main per-question attributes out of the field `config` JSON
 * into real columns on information_template_fields (one row per question):
 * - options: choice options for single/multiple/dropdown fields
 * - guide_text: per-question guidance text shown to respondents
 * - semantic_role / master_data_ref: restored (dropped in 1731998800000)
 *   because demand consolidation and master-data selectors need them as
 *   queryable columns, not buried inside JSON.
 * The `config` JSONB column remains the full-fidelity field snapshot used
 * for rendering; these columns are the queryable projection (backfilled
 * from existing config values below).
 */
export class AddInformationTemplateFieldAttributeColumns1731999000000 implements MigrationInterface {
  name = 'AddInformationTemplateFieldAttributeColumns1731999000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE information_template_fields ADD COLUMN IF NOT EXISTS options jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE information_template_fields ADD COLUMN IF NOT EXISTS guide_text text`,
    );
    await queryRunner.query(
      `ALTER TABLE information_template_fields ADD COLUMN IF NOT EXISTS semantic_role varchar(32)`,
    );
    await queryRunner.query(
      `ALTER TABLE information_template_fields ADD COLUMN IF NOT EXISTS master_data_ref varchar(32)`,
    );
    const comments: Array<[string, string]> = [
      [
        'options',
        'Danh sách lựa chọn cho trường chọn một/nhiều/dropdown dạng JSON.',
      ],
      [
        'guide_text',
        'Nội dung hướng dẫn hiển thị cho người trả lời của câu hỏi này.',
      ],
      [
        'semantic_role',
        'Vai trò nghiệp vụ cho tổng hợp (itemId, quantity, expectedDate…) nếu ánh xạ ở cấp field.',
      ],
      [
        'master_data_ref',
        'Tham chiếu master data cho field chọn (item, supplier, user, department, org_unit, cost_center).',
      ],
    ];
    for (const [column, comment] of comments) {
      await queryRunner.query(
        `COMMENT ON COLUMN "information_template_fields"."${column}" IS '${comment.replaceAll("'", "''")}'`,
      );
    }
    // Backfill from the existing config JSON projections.
    await queryRunner.query(`
      UPDATE information_template_fields SET
        options = CASE WHEN jsonb_typeof(config->'options') = 'array' THEN config->'options' ELSE NULL END,
        guide_text = CASE WHEN jsonb_typeof(config->'guideText') = 'string' THEN config->>'guideText' ELSE NULL END,
        semantic_role = NULLIF(config->>'semanticRole', ''),
        master_data_ref = NULLIF(config->>'masterDataRef', '')
      WHERE config IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE information_template_fields DROP COLUMN IF EXISTS options`,
    );
    await queryRunner.query(
      `ALTER TABLE information_template_fields DROP COLUMN IF EXISTS guide_text`,
    );
    await queryRunner.query(
      `ALTER TABLE information_template_fields DROP COLUMN IF EXISTS semantic_role`,
    );
    await queryRunner.query(
      `ALTER TABLE information_template_fields DROP COLUMN IF EXISTS master_data_ref`,
    );
  }
}
