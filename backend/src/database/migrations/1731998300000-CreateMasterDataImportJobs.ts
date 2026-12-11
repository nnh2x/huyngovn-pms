import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateMasterDataImportJobs1731998300000 implements MigrationInterface {
  name = 'CreateMasterDataImportJobs1731998300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE master_data_import_jobs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
        entity_type varchar(64) NOT NULL, import_mode varchar(16) NOT NULL DEFAULT 'UPSERT',
        file_name varchar(255) NOT NULL, checksum varchar(64) NOT NULL,
        status varchar(32) NOT NULL, stage varchar(64) NOT NULL DEFAULT 'queued',
        progress integer NOT NULL DEFAULT 0, total_rows integer NOT NULL DEFAULT 0,
        processed_rows integer NOT NULL DEFAULT 0, inserted_rows integer NOT NULL DEFAULT 0,
        updated_rows integer NOT NULL DEFAULT 0, skipped_rows integer NOT NULL DEFAULT 0,
        failed_rows integer NOT NULL DEFAULT 0, created_by uuid NOT NULL REFERENCES users(id),
        idempotency_key varchar(128) NOT NULL, preview_version integer NOT NULL DEFAULT 0,
        confirmation_hash varchar(64), error_code varchar(64), error_message varchar(500),
        started_at timestamptz, completed_at timestamptz, expires_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        next_action varchar(16) NOT NULL DEFAULT 'VALIDATE', queue_generation integer NOT NULL DEFAULT 0,
        UNIQUE (tenant_id, idempotency_key)
      );
      CREATE INDEX idx_master_data_import_jobs_tenant_created ON master_data_import_jobs (tenant_id, created_at DESC);
      CREATE INDEX idx_master_data_import_jobs_active ON master_data_import_jobs (status, updated_at)
        WHERE status IN ('QUEUED','VALIDATING','PROCESSING','GENERATING_RESULT','RETRYING');
      CREATE TABLE master_data_import_job_files (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
        import_job_id uuid NOT NULL REFERENCES master_data_import_jobs(id) ON DELETE CASCADE,
        file_type varchar(16) NOT NULL, original_file_name varchar(255) NOT NULL,
        storage_key varchar(1024) NOT NULL UNIQUE, mime_type varchar(255) NOT NULL,
        file_size bigint NOT NULL, checksum varchar(64) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz,
        UNIQUE (import_job_id, file_type)
      );
      CREATE INDEX idx_master_data_import_job_files_tenant ON master_data_import_job_files (tenant_id, import_job_id);
      CREATE TABLE master_data_import_job_rows (
        id bigserial PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES tenants(id),
        import_job_id uuid NOT NULL REFERENCES master_data_import_jobs(id) ON DELETE CASCADE,
        row_number integer NOT NULL, source_data jsonb NOT NULL, planned_data jsonb, before_data jsonb,
        action varchar(16), status varchar(16) NOT NULL DEFAULT 'PREVIEW',
        error_code varchar(64), error_message varchar(500), changed_fields jsonb NOT NULL DEFAULT '[]',
        before_updated_at timestamptz, processed_at timestamptz,
        UNIQUE (import_job_id, row_number)
      );
      CREATE INDEX idx_master_data_import_job_rows_tenant_job ON master_data_import_job_rows (tenant_id, import_job_id, row_number);
      CREATE TABLE master_data_import_job_events (
        id bigserial PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES tenants(id),
        import_job_id uuid NOT NULL REFERENCES master_data_import_jobs(id) ON DELETE CASCADE,
        status varchar(32) NOT NULL, stage varchar(64) NOT NULL, message varchar(500),
        metadata jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_master_data_import_job_events_tenant_job ON master_data_import_job_events (tenant_id, import_job_id, created_at);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS master_data_import_job_events, master_data_import_job_rows, master_data_import_job_files, master_data_import_jobs`,
    );
  }
}
