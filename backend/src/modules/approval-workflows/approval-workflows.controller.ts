import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { isPaginatedQuery } from '../../common/dto/pagination-query.dto';
import { ListApprovalWorkflowsQueryDto } from './dto/list-approval-workflows-query.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { ApprovalWorkflowsService } from './approval-workflows.service';
import { CreateApprovalWorkflowDto } from './dto/create-approval-workflow.dto';
import { MatchApprovalWorkflowDto } from './dto/match-approval-workflow.dto';
import { UpdateApprovalWorkflowDto } from './dto/update-approval-workflow.dto';

@ApiTags('approval-workflows')
@ApiBearerAuth()
@Controller('approval-workflows')
export class ApprovalWorkflowsController {
  constructor(private readonly service: ApprovalWorkflowsService) {}

  @Post()
  @Roles('buyer', 'platform_admin')
  create(
    @Body() dto: CreateApprovalWorkflowDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.create(dto, user);
  }

  @Get()
  @Roles('buyer', 'platform_admin')
  list(
    @CurrentUser() user: RequestUser,
    @Query() query: ListApprovalWorkflowsQueryDto,
  ) {
    return this.service.list(
      user,
      isPaginatedQuery(query) ? query : undefined,
      query.status,
      query.search,
    );
  }

  @Post('match')
  @Roles('buyer', 'platform_admin')
  match(
    @Body() dto: MatchApprovalWorkflowDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.match(dto, user);
  }

  @Patch(':id')
  @Roles('buyer', 'platform_admin')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateApprovalWorkflowDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.update(id, dto, user);
  }

  @Get(':id')
  @Roles('buyer', 'platform_admin')
  getById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.getById(id, user);
  }

  @Post(':id/activate')
  @Roles('buyer', 'platform_admin')
  activate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.activate(id, user);
  }

  @Post(':id/new-version')
  @Roles('buyer', 'platform_admin')
  newVersion(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.newVersion(id, user);
  }
}
