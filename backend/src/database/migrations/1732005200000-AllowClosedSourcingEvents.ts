import { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowClosedSourcingEvents1732005200000 implements MigrationInterface {
  name = 'AllowClosedSourcingEvents1732005200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sourcing_events" DROP CONSTRAINT IF EXISTS "CHK_sourcing_event_status"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sourcing_events" ADD CONSTRAINT "CHK_sourcing_event_status" CHECK (status IN ('draft', 'sent', 'closed', 'cancelled'))`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const [{ hasClosedEvents }] = await queryRunner.query(
      `SELECT EXISTS (SELECT 1 FROM "sourcing_events" WHERE "status" = 'closed') AS "hasClosedEvents"`,
    );
    if (hasClosedEvents) {
      throw new Error(
        'Cannot remove the closed status constraint while closed sourcing events exist',
      );
    }
    await queryRunner.query(
      `ALTER TABLE "sourcing_events" DROP CONSTRAINT IF EXISTS "CHK_sourcing_event_status"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sourcing_events" ADD CONSTRAINT "CHK_sourcing_event_status" CHECK (status IN ('draft', 'sent', 'cancelled'))`,
    );
  }
}
