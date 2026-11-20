import { MigrationInterface, QueryRunner } from 'typeorm';

export class SourcingSupplierInvitation1731992900000 implements MigrationInterface {
  name = 'SourcingSupplierInvitation1731992900000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "sourcing_event_supplier_invitations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "sourcing_event_id" uuid NOT NULL,
        "buyer_supplier_relationship_id" uuid NOT NULL,
        "supplier_tenant_id" uuid NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'pending',
        "invited_by_user_id" uuid NOT NULL,
        "responded_at" TIMESTAMP WITH TIME ZONE,
        "responded_by_user_id" uuid,
        "invite_batch_key" character varying(128) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_sourcing_event_supplier_invitations" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_sourcing_supplier_invite_status" CHECK (
          status IN ('pending', 'accepted', 'declined')
        ),
        CONSTRAINT "FK_sourcing_supplier_invite_event" FOREIGN KEY ("sourcing_event_id")
          REFERENCES "sourcing_events"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_sourcing_supplier_invite_link" FOREIGN KEY ("buyer_supplier_relationship_id")
          REFERENCES "buyer_supplier_relationships"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_sourcing_supplier_invite_unique"
        ON "sourcing_event_supplier_invitations" ("sourcing_event_id", "buyer_supplier_relationship_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_sourcing_supplier_invite_supplier_tenant"
        ON "sourcing_event_supplier_invitations" ("supplier_tenant_id", "status")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS "sourcing_event_supplier_invitations"`,
    );
  }
}
