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
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import {
  AddRecipientsDto,
  ConvertDto,
  CreateRequestDto,
  ExtendDeadlineDto,
  ListAssignmentsQueryDto,
  ListRequestsQueryDto,
  RemindDto,
  UpdateRequestDto,
} from './dto/information-survey.dto';
import { InformationIntegrationService } from './services/information-integration.service';
import { InformationRequestsService } from './services/information-requests.service';
import { InformationResponsesService } from './services/information-responses.service';

@ApiTags('information-survey-requests')
@ApiBearerAuth()
@Controller('information-survey/requests')
export class InformationRequestsController {
  constructor(
    private readonly requests: InformationRequestsService,
    private readonly responses: InformationResponsesService,
    private readonly integration: InformationIntegrationService,
  ) {}

  @Post('preview-recipients')
  @Roles('buyer', 'platform_admin')
  previewRecipients(
    @Body() dto: CreateRequestDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.previewRecipients(dto, user);
  }

  @Post()
  @Roles('buyer', 'platform_admin')
  create(@Body() dto: CreateRequestDto, @CurrentUser() user: RequestUser) {
    return this.requests.create(dto, user);
  }

  @Get()
  @Roles('buyer', 'platform_admin')
  list(@CurrentUser() user: RequestUser, @Query() query: ListRequestsQueryDto) {
    return this.requests.list(user, query);
  }

  @Get(':id')
  @Roles('buyer', 'supplier', 'platform_admin')
  getOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.getDetail(id, user);
  }

  @Patch(':id')
  @Roles('buyer', 'platform_admin')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRequestDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.update(id, dto, user);
  }

  @Post(':id/publish')
  @Roles('buyer', 'platform_admin')
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.publish(id, user);
  }

  @Post(':id/duplicate')
  @Roles('buyer', 'platform_admin')
  duplicate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.duplicate(id, user);
  }

  @Post(':id/cancel')
  @Roles('buyer', 'platform_admin')
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.cancel(id, user);
  }

  @Post(':id/close')
  @Roles('buyer', 'platform_admin')
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.close(id, user);
  }

  @Post(':id/extend-deadline')
  @Roles('buyer', 'platform_admin')
  extendDeadline(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ExtendDeadlineDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.extendDeadline(id, dto, user);
  }

  @Post(':id/remind')
  @Roles('buyer', 'platform_admin')
  remind(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RemindDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.remind(id, dto, user);
  }

  @Post(':id/recipients')
  @Roles('buyer', 'platform_admin')
  addRecipients(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddRecipientsDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.addRecipients(id, dto, user);
  }

  @Post(':id/convert')
  @Roles('buyer', 'platform_admin')
  convert(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConvertDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.integration.convert(id, dto, user);
  }

  @Get(':id/links')
  @Roles('buyer', 'supplier', 'platform_admin')
  links(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.integration.listLinks(id, user);
  }

  @Get(':id/assignments')
  @Roles('buyer', 'platform_admin')
  assignments(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ListAssignmentsQueryDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.listAssignments(id, query, user);
  }

  @Get(':id/responses')
  @Roles('buyer', 'platform_admin')
  listResponses(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('status') status: string | undefined,
    @Query('page') page: string | undefined,
    @Query('limit') limit: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.responses.listResponsesForRequest(id, user, {
      status,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get(':id/attachments')
  @Roles('buyer', 'platform_admin')
  attachments(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.listRequestAttachments(id, user);
  }

  @Get(':id/activity')
  @Roles('buyer', 'platform_admin')
  activity(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requests.activityForRequest(id, user);
  }
}
