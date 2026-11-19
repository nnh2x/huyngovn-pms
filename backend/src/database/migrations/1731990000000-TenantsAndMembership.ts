import { MigrationInterface, QueryRunner } from 'typeorm';

export class TenantsAndMembership1731990000000 implements MigrationInterface {
  name = 'TenantsAndMembership1731990000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "tenants" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "slug" character varying(64) NOT NULL,
        "name" character varying(255) NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenants" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_tenants_status" CHECK (status IN ('active', 'suspended'))
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_tenants_slug" ON "tenants" ("slug")`,
    );

    await queryRunner.query(`
      CREATE TABLE "tenant_memberships" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenant_memberships" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tenant_memberships_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_tenant_memberships_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_tenant_memberships_tenant_user" ON "tenant_memberships" ("tenant_id", "user_id")`,
    );

    await queryRunner.query(`
      ALTER TABLE "users"
      ADD CONSTRAINT "FK_users_tenant" FOREIGN KEY ("tenant_id")
        REFERENCES "tenants"("id") ON DELETE SET NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT "FK_users_tenant"`,
    );
    await queryRunner.query(`DROP TABLE "tenant_memberships"`);
    await queryRunner.query(`DROP TABLE "tenants"`);
  }
}
