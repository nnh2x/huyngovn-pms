import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response, Request } from 'express';
import { CurrentUser } from '../../auth/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import type { RequestUser } from '../../auth/jwt.strategy';
import { assertTenantAccess } from '../../tenants/tenant-access';
import { AgentOrchestratorService } from './agent-orchestrator.service';
import { ConversationService } from './conversation.service';
import { CreateConversationDto, SendAgentMessageDto } from './dto/agent.dto';
import type { AgentEvent } from './agent.types';

/**
 * AI Procurement Agent API (read-only MVP, Phase 1-3).
 * Tenant/user always come from the JWT; a platform_admin may scope
 * to another tenant only via the validated create-conversation
 * tenantId hint. Tool execution re-checks tenant inside every
 * business service.
 */
@ApiTags('ai')
@ApiBearerAuth()
@Roles('buyer', 'platform_admin')
@Controller('ai/agent')
export class ProcurementAgentController {
  constructor(
    private readonly orchestrator: AgentOrchestratorService,
    private readonly conversations: ConversationService,
  ) {}

  private scopedUser(user: RequestUser, tenantHint?: string): RequestUser {
    if (user.role === 'platform_admin' && tenantHint) {
      assertTenantAccess(tenantHint, user);
      return { ...user, tenantId: tenantHint };
    }
    if (!user.tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    assertTenantAccess(user.tenantId, user);
    return user;
  }

  @Post('conversations')
  async createConversation(
    @Body() dto: CreateConversationDto,
    @CurrentUser() user: RequestUser,
  ) {
    const scoped = this.scopedUser(user, dto.tenantId);
    const conversation = await this.conversations.create(scoped, {
      module: dto.module ?? 'sourcing',
      entityType: dto.entityType ?? null,
      entityId: dto.entityId ?? null,
      title: dto.title ?? null,
    });
    return { ...conversation, tenantId: scoped.tenantId };
  }

  @Get('conversations')
  async listConversations(
    @Query('module') module?: string,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('tenantId') tenantId?: string,
    @CurrentUser() user?: RequestUser,
  ) {
    const scoped = this.scopedUser(user!, tenantId);
    return this.conversations.listMine(scoped, {
      module,
      entityType,
      entityId,
    });
  }

  @Get('conversations/:id')
  async getConversation(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('tenantId') tenantId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    const scoped = this.scopedUser(user, tenantId);
    const conversation = await this.conversations.getMine(scoped, id);
    const messages = await this.conversations.listMessages(scoped, id);
    return { conversation, messages };
  }

  @Post('conversations/:id/messages')
  @HttpCode(200)
  async sendMessage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendAgentMessageDto,
    @CurrentUser() user: RequestUser,
  ) {
    const scoped = this.scopedUser(user);
    const conversation = await this.conversations.getMine(scoped, id);
    return this.orchestrator.run({
      user: scoped,
      conversation,
      userText: dto.content,
      context: dto.context,
    });
  }

  @Post('conversations/:id/messages/stream')
  @HttpCode(200)
  async sendMessageStream(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendAgentMessageDto,
    @CurrentUser() user: RequestUser,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const scoped = this.scopedUser(user);
    const conversation = await this.conversations.getMine(scoped, id);

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    const abort = new AbortController();
    req.on('close', () => abort.abort());

    const emit = (e: AgentEvent) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(e)}\n\n`);
      }
    };

    try {
      await this.orchestrator.run({
        user: scoped,
        conversation,
        userText: dto.content,
        context: dto.context,
        emit,
        signal: abort.signal,
      });
    } catch (err) {
      // Orchestrator already emitted response.failed/agent.cancelled
      // for handled failures; surface unexpected errors as a frame.
      const message = err instanceof Error ? err.message : 'Agent run failed';
      if (!abort.signal.aborted) {
        emit({ event: 'response.failed', data: { error: message } });
      }
    } finally {
      if (!res.writableEnded) res.end();
    }
  }

  @Post('runs/:runId/cancel')
  @HttpCode(200)
  cancelRun(
    @Param('runId', ParseUUIDPipe) runId: string,
    @CurrentUser() user: RequestUser,
  ) {
    void user;
    const cancelled = this.orchestrator.cancel(runId);
    return { cancelled };
  }
}
