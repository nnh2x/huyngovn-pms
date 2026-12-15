import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The invitation lifecycle already includes `revoked` (buyer revokes a
 * pending invitation; RFQ cancellation revokes all still-pending
 * invitations) but the original CHECK constraint only allowed
 * pending/accepted/declined, so those updates were rejected by the
 * database. Extend the constraint to the full lifecycle.
 */
export class AllowRevokedSupplierInvitationStatus1732002000000 implements MigrationInterface {
  name = 'AllowRevokedSupplierInvitationStatus1732002000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "sourcing_event_supplier_invitations"
      DROP CONSTRAINT IF EXISTS "CHK_sourcing_supplier_invite_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "sourcing_event_supplier_invitations"
      ADD CONSTRAINT "CHK_sourcing_supplier_invite_status"
      CHECK (status IN ('pending', 'accepted', 'declined', 'revoked'))
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "sourcing_event_supplier_invitations"
      SET "status" = 'pending' WHERE "status" = 'revoked'
    `);
    await queryRunner.query(`
      ALTER TABLE "sourcing_event_supplier_invitations"
      DROP CONSTRAINT IF EXISTS "CHK_sourcing_supplier_invite_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "sourcing_event_supplier_invitations"
      ADD CONSTRAINT "CHK_sourcing_supplier_invite_status"
      CHECK (status IN ('pending', 'accepted', 'declined'))
    `);
  }
}
