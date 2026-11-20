import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from './audit.service';
import { ListAuditEventsQueryDto } from './dto/list-audit-events-query.dto';
import { DocumentsService } from './documents.service';
import { EnqueueOutboxDto, NextSequenceDto } from './dto/enqueue-outbox.dto';
import { OutboxService } from './outbox.service';
import { SequencesService } from './sequences.service';

@ApiTags('common')
@ApiBearerAuth()
@Controller('common')
export class CommonServicesController {
  constructor(
    private readonly audit: AuditService,
    private readonly sequences: SequencesService,
    private readonly outbox: OutboxService,
    private readonly documents: DocumentsService,
  ) {}

  @Get('audit-events')
  @Roles('platform_admin', 'buyer', 'supplier')
  @ApiOkResponse({ description: 'Paginated audit log (tenant-scoped)' })
  listAudit(
    @CurrentUser() user: RequestUser,
    @Query() query: ListAuditEventsQueryDto,
  ) {
    return this.audit.listForUser(user, query);
  }

  @Get('document-history/:resourceType/:resourceId')
  @Roles('platform_admin', 'buyer', 'supplier')
  @ApiOkResponse({ description: 'Chronological audit events for one resource' })
  documentHistory(
    @CurrentUser() user: RequestUser,
    @Param('resourceType') resourceType: string,
    @Param('resourceId') resourceId: string,
  ) {
    return this.audit.documentHistory(user, resourceType, resourceId);
  }

  @Post('sequences/:key/next')
  @Roles('platform_admin', 'buyer', 'supplier')
  nextSequence(
    @Param('key') sequenceKey: string,
    @Body() body: NextSequenceDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.sequences.next(user, sequenceKey, { tenantId: body.tenantId });
  }

  @Post('outbox')
  @Roles('platform_admin')
  enqueue(@Body() dto: EnqueueOutboxDto) {
    return this.outbox.enqueue(dto);
  }

  @Post('outbox/:id/retry')
  @Roles('platform_admin')
  retryOutbox(@Param('id', ParseUUIDPipe) id: string) {
    return this.outbox.retry(id);
  }

  @Post('documents')
  @Roles('buyer', 'supplier', 'platform_admin')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  upload(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: RequestUser,
  ) {
    return this.documents.saveUpload(user, file);
  }

  @Get('documents/:id/download')
  @Roles('buyer', 'supplier', 'platform_admin')
  async download(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { stream, mimeType, filename } = await this.documents.download(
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
}
