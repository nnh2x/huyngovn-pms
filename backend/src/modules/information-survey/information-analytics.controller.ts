import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import {
  AiTemplateSuggestionDto,
  AnalyticsQueryDto,
  CreateExportJobDto,
  ListExportJobsQueryDto,
} from './dto/information-survey.dto';
import { InformationAiService } from './services/information-ai.service';
import { InformationAnalyticsService } from './services/information-analytics.service';
import { InformationDirectoryService } from './services/information-directory.service';
import { InformationExportsService } from './services/information-exports.service';

@ApiTags('information-survey-analytics')
@ApiBearerAuth()
@Controller('information-survey')
export class InformationAnalyticsController {
  constructor(
    private readonly analytics: InformationAnalyticsService,
    private readonly exports: InformationExportsService,
    private readonly directory: InformationDirectoryService,
    private readonly ai: InformationAiService,
  ) {}

  @Get('analytics/overview')
  @Roles('buyer', 'supplier', 'platform_admin')
  overview(
    @CurrentUser() user: RequestUser,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.analytics.overview(user, query);
  }

  @Get('requests/:id/comparison')
  @Roles('buyer', 'platform_admin')
  comparison(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('supplierIds') supplierIds: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.analytics.comparison(
      id,
      user,
      supplierIds ? supplierIds.split(',').filter(Boolean) : undefined,
    );
  }

  @Get('requests/:id/demand-consolidation')
  @Roles('buyer', 'platform_admin')
  demand(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('groupBy') groupBy: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.analytics.demandConsolidation(id, user, groupBy ?? 'item');
  }

  @Post('requests/:id/exports')
  @Roles('buyer', 'supplier', 'platform_admin')
  createExportJob(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateExportJobDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.exports
      .createJob(
        id,
        dto.kind as never,
        {
          ...(dto.params ?? {}),
          ...(dto.responseId ? { responseId: dto.responseId } : {}),
        },
        user,
      )
      .then((job) => {
        const { resultStorageKey: _h, ...rest } = job;
        void _h;
        return dto.responseId ? { ...rest, responseId: dto.responseId } : rest;
      });
  }

  @Get('requests/:id/export')
  @Roles('buyer', 'supplier', 'platform_admin')
  async downloadExport(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('kind') kind: string,
    @Query('responseId') responseId: string | undefined,
    @Query('groupBy') groupBy: string | undefined,
    @CurrentUser() user: RequestUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const allowed = [
      'response',
      'all_responses',
      'comparison',
      'demand',
      'summary',
      'attachments',
    ];
    const exportKind = allowed.includes(kind) ? kind : 'all_responses';
    const { buffer, filename, mimeType } = await this.exports.generate(
      id,
      exportKind as never,
      {
        ...(responseId ? { responseId } : {}),
        ...(groupBy ? { groupBy } : {}),
      },
      user,
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename.replace(/"/g, '')}"`,
    );
    return buffer;
  }

  @Get('exports')
  @Roles('buyer', 'supplier', 'platform_admin')
  listExports(
    @CurrentUser() user: RequestUser,
    @Query() query: ListExportJobsQueryDto,
  ) {
    return this.exports.listJobs(user, query);
  }

  @Get('exports/:id')
  @Roles('buyer', 'supplier', 'platform_admin')
  getExport(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.exports.getJob(id, user);
  }

  @Post('exports/:id/retry')
  @Roles('buyer', 'platform_admin')
  retryExport(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.exports.retryJob(id, user);
  }

  @Get('exports/:id/download')
  @Roles('buyer', 'supplier', 'platform_admin')
  async downloadExportJob(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { stream, mimeType, filename } = await this.exports.downloadJob(
      id,
      user,
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename.replace(/"/g, '')}"`,
    );
    return stream;
  }

  @Get('directory/users')
  @Roles('buyer', 'supplier', 'platform_admin')
  directoryUsers(
    @CurrentUser() user: RequestUser,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.directory.listUsers(user, query);
  }

  @Get('directory/suppliers')
  @Roles('buyer', 'supplier', 'platform_admin')
  directorySuppliers(
    @CurrentUser() user: RequestUser,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.directory.listSuppliers(user, query);
  }

  @Get('directory/items')
  @Roles('buyer', 'supplier', 'platform_admin')
  directoryItems(
    @CurrentUser() user: RequestUser,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.directory.listItems(user, query);
  }

  @Get('directory/org-units')
  @Roles('buyer', 'supplier', 'platform_admin')
  directoryOrgUnits(
    @CurrentUser() user: RequestUser,
    @Query() query: AnalyticsQueryDto,
    @Query('type') type: string | undefined,
  ) {
    return this.directory.listOrgUnits(user, { ...query, type });
  }

  @Get('directory/cost-centers')
  @Roles('buyer', 'supplier', 'platform_admin')
  directoryCostCenters(
    @CurrentUser() user: RequestUser,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.directory.listCostCenters(user, query);
  }

  @Post('ai/template-suggestion')
  @Roles('buyer', 'platform_admin')
  aiTemplateSuggestion(
    @Body() dto: AiTemplateSuggestionDto,
    @CurrentUser() user: RequestUser,
  ) {
    void user;
    return this.ai.suggestTemplate(dto);
  }
}
