import { MigrationInterface, QueryRunner } from 'typeorm';

export class RequireInitialPasswordChange1731995000000 implements MigrationInterface {
  name = 'RequireInitialPasswordChange1731995000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
        ADD COLUMN "must_change_password" boolean NOT NULL DEFAULT false
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "users"."must_change_password" IS 'Yêu cầu người dùng đổi mật khẩu khởi tạo trước khi dùng hệ thống.'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users" DROP COLUMN "must_change_password"
    `);
  }
}
