import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import {
  ApplyPrLineRequirementsDto,
  CopyPrLineRequirementsDto,
  DocumentReviewDto,
  SaveQuotationRequirementDraftDto,
  UpsertPrLineRequirementDto,
} from './dto/information-survey.dto';
import { RfqRequirementsService } from './services/rfq-requirements.service';

@ApiTags('information-survey-rfq-requirements')
@ApiBearerAuth()
@Controller('information-survey')
export class RfqRequirementsController {
  constructor(private readonly requirements: RfqRequirementsService) {}

  // Static segments first so they are not captured as :lineId by route order.

  @Post('purchase-requisition-lines/rfq-requirements/apply-multiple')
  @Roles('buyer', 'platform_admin')
  applyMultiple(
    @Body() dto: ApplyPrLineRequirementsDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requirements.applyToMultiple(dto, user);
  }

  @Post('purchase-requisition-lines/rfq-requirements/copy')
  @Roles('buyer', 'platform_admin')
  copy(
    @Body() dto: CopyPrLineRequirementsDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requirements.copyRequirements(dto, user);
  }

  @Get('purchase-requisitions/:prId/rfq-requirements')
  @Roles('buyer', 'supplier', 'platform_admin')
  listForPr(
    @Param('prId', ParseUUIDPipe) prId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requirements.listForPr(prId, user);
  }

  @Get('purchase-requisition-lines/:lineId/rfq-requirements')
  @Roles('buyer', 'supplier', 'platform_admin')
  listForLine(
    @Param('lineId', ParseUUIDPipe) lineId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requirements.listForPrLine(lineId, user);
  }

  @Post('purchase-requisition-lines/:lineId/rfq-requirements')
  @Roles('buyer', 'platform_admin')
  upsert(
    @Param('lineId', ParseUUIDPipe) lineId: string,
    @Body() dto: UpsertPrLineRequirementDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requirements.upsert(lineId, dto, user);
  }

  @Delete('purchase-requisition-lines/:lineId/rfq-requirements/:reqId')
  @Roles('buyer', 'platform_admin')
  remove(
    @Param('lineId', ParseUUIDPipe) lineId: string,
    @Param('reqId', ParseUUIDPipe) reqId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requirements.remove(lineId, reqId, user);
  }

  @Get('sourcing-events/:id/rfq-requirements')
  @Roles('buyer', 'platform_admin')
  listForEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requirements.listForEvent(id, user);
  }

  @Get('sourcing-events/:id/rfq-requirement-comparison')
  @Roles('buyer', 'platform_admin')
  comparison(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('rfqLineId') rfqLineId: string | undefined,
    @Query('quotationIds') quotationIds: string | undefined,
    @Query('templateId') templateId: string | undefined,
    @Query('status') status: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requirements.comparison(id, user, {
      rfqLineId,
      quotationIds: quotationIds
        ? quotationIds.split(',').filter(Boolean)
        : undefined,
      templateId,
      status,
    });
  }

  @Get('supplier-quotations/:id/rfq-requirements')
  @Roles('buyer', 'supplier', 'platform_admin')
  getForQuotation(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requirements.getForQuotation(id, user);
  }

  @Post('supplier-quotations/:id/rfq-requirements/:reqId/draft')
  @Roles('buyer', 'supplier', 'platform_admin')
  saveDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('reqId', ParseUUIDPipe) reqId: string,
    @Body() dto: SaveQuotationRequirementDraftDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requirements.saveDraft(id, reqId, dto, user);
  }

  @Post('supplier-quotations/:id/rfq-requirements/:reqId/attachments')
  @Roles('buyer', 'supplier', 'platform_admin')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 25 * 1024 * 1024 },
    }),
  )
  uploadAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('reqId', ParseUUIDPipe) reqId: string,
    @Body('fieldKey') fieldKey: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requirements.uploadAttachment(id, reqId, fieldKey, file, user);
  }

  @Delete(
    'supplier-quotations/:id/rfq-requirements/:reqId/attachments/:attachmentId',
  )
  @Roles('buyer', 'supplier', 'platform_admin')
  removeAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('reqId', ParseUUIDPipe) reqId: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requirements.removeAttachment(id, reqId, attachmentId, user);
  }

  @Patch('supplier-quotations/:id/rfq-requirements/:reqId/document-review')
  @Roles('buyer', 'platform_admin')
  documentReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('reqId', ParseUUIDPipe) reqId: string,
    @Body() dto: DocumentReviewDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.requirements.setDocumentReview(id, reqId, dto, user);
  }
}
