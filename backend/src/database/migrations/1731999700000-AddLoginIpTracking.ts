import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Login IP tracking: last login IP/time on users, and the IP/user-agent
 * captured when each refresh session was created. Full login history
 * (success + failure) is written to audit_events by the auth service.
 */
export class AddLoginIpTracking1731999700000 implements MigrationInterface {
  name = 'AddLoginIpTracking1731999700000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_ip varchar(45);`,
    );
    await queryRunner.query(
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at timestamptz;`,
    );
    await queryRunner.query(
      `ALTER TABLE refresh_sessions ADD COLUMN IF NOT EXISTS ip_address varchar(45);`,
    );
    await queryRunner.query(
      `ALTER TABLE refresh_sessions ADD COLUMN IF NOT EXISTS user_agent varchar(512);`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN users.last_login_ip IS 'Địa chỉ IP của lần đăng nhập gần nhất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN users.last_login_at IS 'Thời điểm đăng nhập gần nhất.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN refresh_sessions.ip_address IS 'Địa chỉ IP ghi nhận tại thời điểm tạo phiên đăng nhập.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN refresh_sessions.user_agent IS 'User-Agent của trình duyệt tại thời điểm tạo phiên đăng nhập.';`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE refresh_sessions DROP COLUMN IF EXISTS user_agent;`,
    );
    await queryRunner.query(
      `ALTER TABLE refresh_sessions DROP COLUMN IF EXISTS ip_address;`,
    );
    await queryRunner.query(
      `ALTER TABLE users DROP COLUMN IF EXISTS last_login_at;`,
    );
    await queryRunner.query(
      `ALTER TABLE users DROP COLUMN IF EXISTS last_login_ip;`,
    );
  }
}
