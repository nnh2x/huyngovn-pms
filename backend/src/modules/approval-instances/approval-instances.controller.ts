import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import type { ApprovalDocumentType } from '../../database/entities/approval-workflow-definition.entity';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { ApprovalInstanceActionsService } from './approval-instance-actions.service';
import { ApprovalInstancesService } from './approval-instances.service';
import { CreateApprovalInstanceDto } from './dto/create-approval-instance.dto';
import { DelegateApprovalTaskDto } from './dto/delegate-task.dto';
import { RecallApprovalInstanceDto } from './dto/recall-instance.dto';
import { ApprovalTaskActionDto } from './dto/task-action.dto';

@ApiTags('approval-instances')
@ApiBearerAuth()
@Controller('approval-instances')
export class ApprovalInstancesController {
  constructor(
    private readonly service: ApprovalInstancesService,
    private readonly actions: ApprovalInstanceActionsService,
  ) {}

  @Post()
  @Roles('buyer', 'platform_admin')
  create(
    @Body() dto: CreateApprovalInstanceDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.create(dto, user);
  }

  @Get('tasks/inbox')
  @Roles('buyer', 'platform_admin')
  inbox(@CurrentUser() user: RequestUser) {
    return this.service.inbox(user);
  }

  @Get('tasks/history')
  @Roles('buyer', 'platform_admin')
  history(@CurrentUser() user: RequestUser) {
    return this.service.history(user);
  }

  @Post('tasks/:taskId/approve')
  @Roles('buyer', 'platform_admin')
  approveTask(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: ApprovalTaskActionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.actions.approveTask(taskId, dto, user);
  }

  @Post('tasks/:taskId/reject')
  @Roles('buyer', 'platform_admin')
  rejectTask(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: ApprovalTaskActionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.actions.rejectTask(taskId, dto, user);
  }

  @Post('tasks/:taskId/return')
  @Roles('buyer', 'platform_admin')
  returnTask(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: ApprovalTaskActionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.actions.returnTask(taskId, dto, user);
  }

  @Post('tasks/:taskId/delegate')
  @Roles('buyer', 'platform_admin')
  delegateTask(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: DelegateApprovalTaskDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.actions.delegateTask(taskId, dto, user);
  }

  @Get()
  @Roles('buyer', 'platform_admin')
  listByDocument(
    @Query('documentType') documentType: ApprovalDocumentType,
    @Query('documentId', ParseUUIDPipe) documentId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.listByDocument(documentType, documentId, user);
  }

  @Get(':id/events')
  @Roles('buyer', 'platform_admin')
  listEvents(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.actions.listEvents(id, user);
  }

  @Post(':id/recall')
  @Roles('buyer', 'platform_admin')
  recall(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecallApprovalInstanceDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.actions.recallInstance(id, dto.idempotencyKey, user);
  }

  @Get(':id')
  @Roles('buyer', 'platform_admin')
  getById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.getById(id, user);
  }
}
