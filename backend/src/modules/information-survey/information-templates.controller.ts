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
  CloneTemplateDto,
  CreateNewVersionDto,
  CreateTemplateDto,
  ListTemplatesQueryDto,
  UpdateTemplateVersionDto,
} from './dto/information-survey.dto';
import { InformationTemplatesService } from './services/information-templates.service';

@ApiTags('information-survey-templates')
@ApiBearerAuth()
@Controller('information-survey/templates')
@Roles('buyer', 'platform_admin')
export class InformationTemplatesController {
  constructor(private readonly templates: InformationTemplatesService) {}

  @Post()
  create(@Body() dto: CreateTemplateDto, @CurrentUser() user: RequestUser) {
    return this.templates.create(dto, user);
  }

  @Get()
  list(
    @CurrentUser() user: RequestUser,
    @Query() query: ListTemplatesQueryDto,
  ) {
    return this.templates.list(user, query);
  }

  @Get(':id')
  getOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.templates.getOne(id, user);
  }

  @Get(':id/version-history')
  versionHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.templates.versionHistory(id, user);
  }

  @Post(':id/new-version')
  createNewVersion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateNewVersionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.templates.createNewVersion(id, dto, user);
  }

  @Post(':id/clone')
  clone(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CloneTemplateDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.templates.clone(id, dto, user);
  }

  @Post(':id/archive')
  archive(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.templates.archive(id, user);
  }

  @Get(':id/versions/:versionId')
  getVersion(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.templates.getVersion(id, versionId, user);
  }

  @Patch(':id/versions/:versionId')
  updateVersion(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: UpdateTemplateVersionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.templates.updateVersion(id, versionId, dto, user);
  }

  @Post(':id/versions/:versionId/publish')
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.templates.publish(id, versionId, user);
  }
}
