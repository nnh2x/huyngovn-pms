import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AiConversation } from '../../../database/entities/ai-conversation.entity';
import { AiMessage } from '../../../database/entities/ai-message.entity';
import type { RequestUser } from '../../auth/jwt.strategy';
import { assertTenantAccess } from '../../tenants/tenant-access';
import type { AgentBlock, AgentSource } from './agent.types';

/**
 * Conversation persistence scoped by tenant + owning user
 * (resolved server-side from the JWT — never from client/LLM input).
 */
@Injectable()
export class ConversationService {
  constructor(
    @InjectRepository(AiConversation)
    private readonly conversations: Repository<AiConversation>,
    @InjectRepository(AiMessage)
    private readonly messages: Repository<AiMessage>,
  ) {}

  private requireTenant(user: RequestUser): string {
    if (!user.tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  async create(
    user: RequestUser,
    input: {
      module?: string;
      entityType?: string | null;
      entityId?: string | null;
      title?: string | null;
    },
  ): Promise<AiConversation> {
    const tenantId = this.requireTenant(user);
    return this.conversations.save(
      this.conversations.create({
        tenantId,
        userId: user.sub,
        module: input.module ?? 'sourcing',
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        title: input.title ?? null,
        contextSummary: null,
      }),
    );
  }

  async listMine(
    user: RequestUser,
    filters: { module?: string; entityType?: string; entityId?: string },
  ): Promise<AiConversation[]> {
    const tenantId = this.requireTenant(user);
    return this.conversations.find({
      where: {
        tenantId,
        userId: user.sub,
        ...(filters.module ? { module: filters.module } : {}),
        ...(filters.entityType ? { entityType: filters.entityType } : {}),
        ...(filters.entityId ? { entityId: filters.entityId } : {}),
      },
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  async getMine(user: RequestUser, id: string): Promise<AiConversation> {
    const tenantId = this.requireTenant(user);
    const conversation = await this.conversations.findOne({
      where: { id, tenantId, userId: user.sub },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');
    return conversation;
  }

  async appendMessage(
    user: RequestUser,
    conversationId: string,
    input: {
      role: 'user' | 'assistant';
      content: string;
      runId?: string | null;
      blocks?: AgentBlock[] | null;
      sources?: AgentSource[] | null;
      model?: string | null;
      promptTokens?: number | null;
      completionTokens?: number | null;
    },
  ): Promise<AiMessage> {
    const tenantId = this.requireTenant(user);
    const saved = await this.messages.save(
      this.messages.create({
        tenantId,
        conversationId,
        runId: input.runId ?? null,
        role: input.role,
        content: input.content,
        blocks: (input.blocks ?? null) as unknown as
          Record<string, unknown>[] | null,
        sources: (input.sources ?? null) as unknown as
          Record<string, unknown>[] | null,
        model: input.model ?? null,
        promptTokens: input.promptTokens ?? null,
        completionTokens: input.completionTokens ?? null,
      }),
    );
    return saved;
  }

  async recentMessages(
    user: RequestUser,
    conversationId: string,
    limit = 10,
  ): Promise<AiMessage[]> {
    const tenantId = this.requireTenant(user);
    const rows = await this.messages.find({
      where: { tenantId, conversationId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
    return rows.reverse();
  }

  async listMessages(
    user: RequestUser,
    conversationId: string,
    limit = 100,
  ): Promise<AiMessage[]> {
    return this.recentMessages(user, conversationId, limit);
  }

  async updateSummary(
    user: RequestUser,
    conversationId: string,
    summary: string,
  ): Promise<void> {
    const tenantId = this.requireTenant(user);
    await this.conversations.update(
      { id: conversationId, tenantId },
      { contextSummary: summary.slice(0, 4000) },
    );
  }

  async touchTitle(
    user: RequestUser,
    conversationId: string,
    title: string,
  ): Promise<void> {
    const tenantId = this.requireTenant(user);
    const conversation = await this.conversations.findOne({
      where: { id: conversationId, tenantId, userId: user.sub },
    });
    if (conversation && !conversation.title) {
      await this.conversations.update(
        { id: conversationId, tenantId },
        { title: title.slice(0, 80) },
      );
    }
  }
}
