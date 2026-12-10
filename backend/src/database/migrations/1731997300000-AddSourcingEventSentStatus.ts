import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the `sent` status to sourcing events: an event moves
 * draft -> sent when invitations are first sent to suppliers, and
 * suppliers record quotations against sent (or still-draft) events.
 * Existing events that already have invitations are backfilled to sent.
 */
export class AddSourcingEventSentStatus1731997300000 implements MigrationInterface {
  name = 'AddSourcingEventSentStatus1731997300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sourcing_events" DROP CONSTRAINT IF EXISTS "CHK_sourcing_event_status"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sourcing_events" ADD CONSTRAINT "CHK_sourcing_event_status" CHECK (status IN ('draft', 'sent', 'cancelled'))`,
    );
    await queryRunner.query(`
      UPDATE "sourcing_events" AS se
      SET "status" = 'sent'
      WHERE se."status" = 'draft'
        AND EXISTS (
          SELECT 1 FROM "sourcing_event_supplier_invitations" AS i
          WHERE i."sourcing_event_id" = se."id"
        )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "sourcing_events" SET "status" = 'draft' WHERE "status" = 'sent'`,
    );
    await queryRunner.query(
      `ALTER TABLE "sourcing_events" DROP CONSTRAINT IF EXISTS "CHK_sourcing_event_status"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sourcing_events" ADD CONSTRAINT "CHK_sourcing_event_status" CHECK (status IN ('draft', 'cancelled'))`,
    );
  }
}
