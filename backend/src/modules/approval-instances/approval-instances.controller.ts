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
import { ApprovalInstancesService } from './approval-instances.service';
import { CreateApprovalInstanceDto } from './dto/create-approval-instance.dto';

@ApiTags('approval-instances')
@ApiBearerAuth()
@Controller('approval-instances')
export class ApprovalInstancesController {
  constructor(private readonly service: ApprovalInstancesService) {}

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

  @Get()
  @Roles('buyer', 'platform_admin')
  listByDocument(
    @Query('documentType') documentType: ApprovalDocumentType,
    @Query('documentId', ParseUUIDPipe) documentId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.listByDocument(documentType, documentId, user);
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
