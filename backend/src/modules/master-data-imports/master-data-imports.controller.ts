import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import type { Response } from 'express';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { JobsService } from '../background-jobs/jobs.service';
import { ItemImportService } from './items/item-import.service';
import { LocationImportService } from './locations/location-import.service';
import { UomImportService } from './uom/uom-import.service';
import { CurrencyImportService } from './currencies/currency-import.service';
import { CostCenterImportService } from './cost-centers/cost-center-import.service';

@ApiTags('item-imports')
@ApiBearerAuth()
@Controller()
export class MasterDataImportsController {
  constructor(
    private readonly imports: ItemImportService,
    private readonly locations: LocationImportService,
    private readonly uoms: UomImportService,
    private readonly currencies: CurrencyImportService,
    private readonly costCenters: CostCenterImportService,
    private readonly jobs: JobsService,
  ) { }

  private importServiceFor(entity: string) {
    switch (entity) {
      case 'locations':
        return this.locations;
      case 'uom':
        return this.uoms;
      case 'currencies':
        return this.currencies;
      case 'cost-centers':
        return this.costCenters;
      default:
        return this.imports;
    }
  }

  @Post('master-data/:entity/import/jobs')
  @HttpCode(202)
  @Roles('buyer', 'platform_admin')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 20 * 1024 * 1024 },
    }),
  )
  create(
    @Param('entity') entity: string,
    @UploadedFile() file: Express.Multer.File,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    if (!file) throw new BadRequestException('Excel file is required');
    return this.importServiceFor(entity).create(
      entity,
      file,
      idempotencyKey,
      user,
    );
  }

  @Get('master-data/:entity/import/template')
  @Roles('buyer', 'platform_admin')
  async template(@Param('entity') entity: string, @Res() res: Response) {
    const file = await this.importServiceFor(entity).template(entity);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${entity}-import-template.xlsx"`,
    );
    res.send(file);
  }

  @Get('master-data/import-jobs')
  @Roles('buyer', 'platform_admin')
  list(
    @CurrentUser() user: RequestUser,
    @Query() query: Record<string, string>,
  ) {
    return this.jobs.list(user, query);
  }

  @Get('master-data/import-jobs/:jobId')
  @Roles('buyer', 'platform_admin')
  get(
    @Param('jobId', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.jobs.get(id, user);
  }

  @Get('master-data/import-jobs/:jobId/preview')
  @Roles('buyer', 'platform_admin')
  preview(
    @Param('jobId', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
    @Query('page') page?: string,
  ) {
    return this.jobs.previewRows(id, user, Number(page ?? 1));
  }

  @Get('master-data/import-jobs/:jobId/events')
  @Roles('buyer', 'platform_admin')
  events(
    @Param('jobId', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.jobs.events(id, user);
  }

  @Post('master-data/import-jobs/:jobId/confirm')
  @Roles('buyer', 'platform_admin')
  confirm(
    @Param('jobId', ParseUUIDPipe) id: string,
    @Body() body: { previewVersion: number },
    @CurrentUser() user: RequestUser,
  ) {
    return this.jobs.confirmJob(id, body?.previewVersion, user);
  }

  @Post('master-data/import-jobs/:jobId/cancel')
  @Roles('buyer', 'platform_admin')
  cancel(
    @Param('jobId', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.jobs.cancel(id, user);
  }

  @Post('master-data/import-jobs/:jobId/retry')
  @Roles('buyer', 'platform_admin')
  retry(
    @Param('jobId', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.jobs.retry(id, user);
  }

  @Get('master-data/import-jobs/:jobId/files')
  @Roles('buyer', 'platform_admin')
  files(
    @Param('jobId', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.jobs.files(id, user);
  }

  @Get('master-data/import-jobs/:jobId/files/:fileId/preview')
  @Roles('buyer', 'platform_admin')
  previewFile(
    @Param('jobId', ParseUUIDPipe) id: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Query('sheet') sheet: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.jobs.previewFile(id, fileId, user, Number(sheet ?? 0));
  }

  @Put('master-data/import-jobs/:jobId/files/:fileId/preview')
  @Roles('buyer', 'platform_admin')
  updateFilePreview(
    @Param('jobId', ParseUUIDPipe) id: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Body()
    body: {
      sheet?: number;
      cells?: Array<{ r: number; c: number; value: string }>;
    },
    @CurrentUser() user: RequestUser,
  ) {
    if (!Array.isArray(body?.cells) || body.cells.length > 5000)
      throw new BadRequestException(
        'cells must be an array of at most 5000 entries',
      );
    return this.jobs.updateFilePreview(
      id,
      fileId,
      user,
      Number(body.sheet ?? 0),
      body.cells,
    );
  }

  @Get('master-data/import-jobs/:jobId/files/:fileId/download')
  @Roles('buyer', 'platform_admin')
  async download(
    @Param('jobId', ParseUUIDPipe) id: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @CurrentUser() user: RequestUser,
    @Res() res: Response,
  ) {
    const file = await this.jobs.download(id, fileId, user);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(file.name)}"`,
    );
    res.send(file.buffer);
  }
}
