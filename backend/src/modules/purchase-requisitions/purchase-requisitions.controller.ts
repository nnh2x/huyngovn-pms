import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { CreatePurchaseRequisitionDto } from './dto/create-purchase-requisition.dto';
import { LinkPrAttachmentDto } from './dto/link-pr-attachment.dto';
import { ListPurchaseRequisitionsQueryDto } from './dto/list-purchase-requisitions-query.dto';
import { ReplacePurchaseRequisitionLinesDto } from './dto/replace-purchase-requisition-lines.dto';
import { UpdatePurchaseRequisitionDto } from './dto/update-purchase-requisition.dto';
import { SubmitPurchaseRequisitionDto } from './dto/submit-purchase-requisition.dto';
import { CancelPurchaseRequisitionDto } from './dto/cancel-purchase-requisition.dto';
import { CopyPurchaseRequisitionDto } from './dto/copy-purchase-requisition.dto';
import { PurchaseRequisitionsService } from './purchase-requisitions.service';

@ApiTags('purchase-requisitions')
@ApiBearerAuth()
@Controller('purchase-requisitions')
export class PurchaseRequisitionsController {
  constructor(private readonly prs: PurchaseRequisitionsService) {}

  @Post()
  @Roles('buyer', 'platform_admin')
  create(
    @Body() dto: CreatePurchaseRequisitionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.create(dto, user);
  }

  @Get()
  @Roles('buyer', 'platform_admin')
  list(
    @Query() query: ListPurchaseRequisitionsQueryDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.list(query, user);
  }

  @Patch(':id')
  @Roles('buyer', 'platform_admin')
  updateHeader(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePurchaseRequisitionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.updateHeader(id, dto, user);
  }

  @Get(':id/attachments')
  @Roles('buyer', 'platform_admin')
  attachments(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.listAttachments(id, user);
  }

  @Post(':id/attachments')
  @Roles('buyer', 'platform_admin')
  linkAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LinkPrAttachmentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.linkAttachment(id, dto, user);
  }

  @Post(':id/revise')
  @Roles('buyer', 'platform_admin')
  revise(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.revise(id, user);
  }

  @Post(':id/copy')
  @Roles('buyer', 'platform_admin')
  copy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CopyPurchaseRequisitionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.copy(id, user, dto);
  }

  @Post(':id/close')
  @Roles('buyer', 'platform_admin')
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.close(id, user);
  }

  @Get(':id')
  @Roles('buyer', 'platform_admin')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.get(id, user);
  }

  @Get(':id/cancellation-impact')
  @Roles('buyer', 'platform_admin')
  cancellationImpact(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.getCancellationImpact(id, user);
  }

  @Get(':id/cancellation-history')
  @Roles('buyer', 'platform_admin')
  cancellationHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.getCancellationHistory(id, user);
  }

  @Get(':id/workspace')
  @Roles('buyer', 'platform_admin')
  workspace(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.getWorkspace(id, user);
  }

  @Get(':id/budget')
  @Roles('buyer', 'platform_admin')
  budget(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.prs.getBudget(id, user, Number(page) || 1, Number(limit) || 20);
  }

  @Get(':id/related-documents')
  @Roles('buyer', 'platform_admin')
  relatedDocuments(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.getRelatedDocuments(id, user);
  }

  @Get(':id/lines/:lineId')
  @Roles('buyer', 'platform_admin')
  lineDetail(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lineId', ParseUUIDPipe) lineId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.getLineDetail(id, lineId, user);
  }

  @Get(':id/budget-reservations')
  @Roles('buyer', 'platform_admin')
  reservations(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.listReservations(id, user);
  }

  @Put(':id/lines')
  @Roles('buyer', 'platform_admin')
  replaceLines(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplacePurchaseRequisitionLinesDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.replaceLines(id, dto, user);
  }

  @Post(':id/submit')
  @Roles('buyer', 'platform_admin')
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitPurchaseRequisitionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.submit(id, dto, user);
  }

  @Post(':id/cancel')
  @Roles('buyer', 'platform_admin')
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelPurchaseRequisitionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.cancel(id, dto, user);
  }

  @Post(':id/recall')
  @Roles('buyer', 'platform_admin')
  recall(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.release(id, 'recall', user);
  }

  @Post(':id/reject')
  @Roles('buyer', 'platform_admin')
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.release(id, 'reject', user);
  }
}
