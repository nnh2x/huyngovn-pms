import { MigrationInterface, QueryRunner } from 'typeorm';

export class SupplierPortalAccounts1731990800000 implements MigrationInterface {
  name = 'SupplierPortalAccounts1731990800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN "supplier_portal_role" character varying(32)
    `);
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD CONSTRAINT "CHK_users_supplier_portal_role"
      CHECK (
        supplier_portal_role IS NULL OR supplier_portal_role IN (
          'admin', 'sales', 'delivery', 'accountant'
        )
      )
    `);
    await queryRunner.query(`
      UPDATE "users"
      SET supplier_portal_role = 'admin'
      WHERE role = 'supplier' AND supplier_portal_role IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT "CHK_users_supplier_portal_role"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "supplier_portal_role"`,
    );
  }
}
