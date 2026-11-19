import { MigrationInterface, QueryRunner } from 'typeorm';

export class DeliveryLocations1731991200000 implements MigrationInterface {
  name = 'DeliveryLocations1731991200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "delivery_locations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "code" character varying(64) NOT NULL,
        "name" character varying(255) NOT NULL,
        "address_line1" character varying(255) NOT NULL,
        "address_line2" character varying(255),
        "city" character varying(128) NOT NULL,
        "postal_code" character varying(32),
        "country" character varying(2) NOT NULL DEFAULT 'VN',
        "receiving_contact_name" character varying(255),
        "receiving_contact_phone" character varying(64),
        "receiving_contact_email" character varying(255),
        "status" character varying(16) NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_delivery_locations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_delivery_locations_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_delivery_location_status" CHECK (status IN ('active', 'inactive'))
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_delivery_locations_tenant_code" ON "delivery_locations" ("tenant_id", "code")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_delivery_locations_tenant" ON "delivery_locations" ("tenant_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "delivery_locations"`);
  }
}
