import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAiAgentTables1731998200000 implements MigrationInterface {
  name = 'CreateAiAgentTables1731998200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ai_conversations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "user_id" uuid,
        "module" character varying(64) NOT NULL,
        "entity_type" character varying(64),
        "entity_id" character varying(64),
        "title" character varying(255),
        "context_summary" text,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ai_conversations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_ai_conversation_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_ai_conversation_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_ai_conversations_tenant_user_created"
      ON "ai_conversations" ("tenant_id", "user_id", "created_at" DESC)
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ai_agent_runs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "correlation_id" character varying(64) NOT NULL,
        "tenant_id" uuid NOT NULL,
        "conversation_id" uuid NOT NULL,
        "user_id" uuid,
        "status" character varying(16) NOT NULL DEFAULT 'running',
        "provider" character varying(64),
        "model" character varying(128),
        "prompt_tokens" integer,
        "completion_tokens" integer,
        "duration_ms" integer,
        "error" text,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ai_agent_runs" PRIMARY KEY ("id"),
        CONSTRAINT "FK_ai_agent_run_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_ai_agent_run_conversation" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversations"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_ai_agent_run_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_ai_agent_runs_correlation"
      ON "ai_agent_runs" ("correlation_id")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_ai_agent_runs_tenant_conversation_created"
      ON "ai_agent_runs" ("tenant_id", "conversation_id", "created_at" DESC)
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ai_messages" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "conversation_id" uuid NOT NULL,
        "run_id" uuid,
        "role" character varying(16) NOT NULL,
        "content" text NOT NULL,
        "blocks" jsonb,
        "sources" jsonb,
        "model" character varying(128),
        "prompt_tokens" integer,
        "completion_tokens" integer,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ai_messages" PRIMARY KEY ("id"),
        CONSTRAINT "FK_ai_message_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_ai_message_conversation" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversations"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_ai_message_run" FOREIGN KEY ("run_id") REFERENCES "ai_agent_runs"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_ai_messages_tenant_conversation_created"
      ON "ai_messages" ("tenant_id", "conversation_id", "created_at" ASC)
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ai_tool_executions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "run_id" uuid NOT NULL,
        "tool_name" character varying(128) NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'running',
        "duration_ms" integer,
        "input_summary" text,
        "error" text,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ai_tool_executions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_ai_tool_execution_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_ai_tool_execution_run" FOREIGN KEY ("run_id") REFERENCES "ai_agent_runs"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_ai_tool_executions_tenant_run_created"
      ON "ai_tool_executions" ("tenant_id", "run_id", "created_at" ASC)
    `);
    const comments: Array<[string, string, string]> = [
      ['ai_conversations', 'tenant_id', 'Tenant sở hữu phiên hội thoại AI.'],
      ['ai_conversations', 'user_id', 'Người dùng tạo phiên hội thoại.'],
      ['ai_conversations', 'module', 'Module nghiệp vụ của phiên hội thoại.'],
      [
        'ai_conversations',
        'entity_type',
        'Loại thực thể ngữ cảnh của phiên hội thoại.',
      ],
      [
        'ai_conversations',
        'entity_id',
        'Định danh thực thể ngữ cảnh của phiên hội thoại.',
      ],
      ['ai_conversations', 'title', 'Tiêu đề phiên hội thoại.'],
      ['ai_conversations', 'context_summary', 'Tóm tắt ngữ cảnh hội thoại.'],
      [
        'ai_agent_runs',
        'correlation_id',
        'Mã tương quan truy vết của lượt chạy agent.',
      ],
      ['ai_agent_runs', 'tenant_id', 'Tenant sở hữu lượt chạy agent.'],
      ['ai_agent_runs', 'conversation_id', 'Phiên hội thoại thuộc lượt chạy.'],
      ['ai_agent_runs', 'user_id', 'Người dùng khởi chạy agent.'],
      ['ai_agent_runs', 'status', 'Trạng thái lượt chạy agent.'],
      ['ai_agent_runs', 'provider', 'Nhà cung cấp AI đã cấu hình khi chạy.'],
      ['ai_agent_runs', 'model', 'Mô hình AI đã dùng khi chạy.'],
      ['ai_messages', 'tenant_id', 'Tenant sở hữu tin nhắn AI.'],
      ['ai_messages', 'conversation_id', 'Phiên hội thoại chứa tin nhắn.'],
      ['ai_messages', 'run_id', 'Lượt chạy agent tạo ra tin nhắn.'],
      ['ai_messages', 'role', 'Vai trò của tin nhắn.'],
      ['ai_messages', 'content', 'Nội dung văn bản của tin nhắn.'],
      ['ai_messages', 'blocks', 'Các khối giao diện cấu trúc dạng JSON.'],
      ['ai_messages', 'sources', 'Nguồn dữ liệu chứng minh dạng JSON.'],
      [
        'ai_tool_executions',
        'tenant_id',
        'Tenant sở hữu bản ghi thực thi công cụ.',
      ],
      ['ai_tool_executions', 'run_id', 'Lượt chạy agent thuộc lần thực thi.'],
      ['ai_tool_executions', 'tool_name', 'Tên công cụ đã thực thi.'],
      ['ai_tool_executions', 'status', 'Trạng thái thực thi công cụ.'],
      [
        'ai_tool_executions',
        'input_summary',
        'Tóm tắt đối số công cụ đã lược bỏ dữ liệu nhạy cảm.',
      ],
    ];
    for (const [table, column, comment] of comments) {
      await queryRunner.query(
        `COMMENT ON COLUMN "${table}"."${column}" IS '${comment.replaceAll("'", "''")}'`,
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "ai_tool_executions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ai_messages"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ai_agent_runs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ai_conversations"`);
  }
}
