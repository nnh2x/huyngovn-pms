import { MigrationInterface, QueryRunner } from 'typeorm';

export class BuyerSupplierRelationship1731990700000 implements MigrationInterface {
  name = 'BuyerSupplierRelationship1731990700000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "buyer_supplier_relationships" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "buyer_tenant_id" uuid NOT NULL,
        "supplier_tenant_id" uuid NOT NULL,
        "supplier_profile_id" uuid NOT NULL,
        "status" character varying(32) NOT NULL DEFAULT 'invited',
        "categories" jsonb NOT NULL DEFAULT '[]',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_buyer_supplier_relationships" PRIMARY KEY ("id"),
        CONSTRAINT "FK_bsr_buyer_tenant" FOREIGN KEY ("buyer_tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_bsr_supplier_tenant" FOREIGN KEY ("supplier_tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_bsr_supplier_profile" FOREIGN KEY ("supplier_profile_id")
          REFERENCES "supplier_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_bsr_status" CHECK (status IN ('invited', 'active', 'suspended', 'blacklisted'))
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_bsr_buyer_supplier" ON "buyer_supplier_relationships" ("buyer_tenant_id", "supplier_tenant_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bsr_buyer" ON "buyer_supplier_relationships" ("buyer_tenant_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bsr_supplier" ON "buyer_supplier_relationships" ("supplier_tenant_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "buyer_supplier_relationships"`);
  }
}
