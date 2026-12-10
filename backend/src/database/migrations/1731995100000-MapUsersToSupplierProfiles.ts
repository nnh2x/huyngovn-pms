import { MigrationInterface, QueryRunner } from 'typeorm';

export class MapUsersToSupplierProfiles1731995100000 implements MigrationInterface {
  name = 'MapUsersToSupplierProfiles1731995100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users" ADD COLUMN "supplier_profile_id" uuid
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "users"."supplier_profile_id" IS
        'Hồ sơ nhà cung cấp mà tài khoản người dùng đại diện trực tiếp.'
    `);
    await queryRunner.query(`
      UPDATE "users" u
      SET "supplier_profile_id" = p."id"
      FROM "supplier_profiles" p
      WHERE u."role" = 'supplier'
        AND u."tenant_id" = p."tenant_id"
        AND p."tenant_id" IS NOT NULL
        AND 1 = (
          SELECT count(*) FROM "supplier_profiles" profile
          WHERE profile."tenant_id" = u."tenant_id"
        )
    `);
    await queryRunner.query(`
      ALTER TABLE "users"
        ADD CONSTRAINT "FK_users_supplier_profile"
          FOREIGN KEY ("supplier_profile_id")
          REFERENCES "supplier_profiles"("id") ON DELETE SET NULL
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_users_supplier_profile_id" ON "users" ("supplier_profile_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_users_supplier_profile_id"`);
    await queryRunner.query(`
      ALTER TABLE "users"
        DROP CONSTRAINT "FK_users_supplier_profile",
        DROP COLUMN "supplier_profile_id"
    `);
  }
}
