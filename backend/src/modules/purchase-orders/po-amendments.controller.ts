import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import {
  ApplyPoAmendmentDto,
  SubmitPoAmendmentDto,
  SupplierPoAmendmentResponseDto,
} from './dto/create-po-amendment.dto';
import { PoAmendmentsService } from './po-amendments.service';
import { PoChangeHistoryService } from './po-change-history.service';

@ApiTags('po-amendments')
@ApiBearerAuth()
@Controller()
export class PoAmendmentsController {
  constructor(
    private readonly amendments: PoAmendmentsService,
    private readonly changeHistory: PoChangeHistoryService,
  ) {}

  @Get('purchase-orders/amendments/:amendmentId')
  @Roles('buyer', 'platform_admin', 'supplier')
  get(
    @Param('amendmentId', ParseUUIDPipe) amendmentId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.amendments.get(amendmentId, user);
  }

  @Post('purchase-orders/amendments/:amendmentId/submit')
  @Roles('buyer', 'platform_admin')
  submit(
    @Param('amendmentId', ParseUUIDPipe) amendmentId: string,
    @Body() dto: SubmitPoAmendmentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.amendments.submit(amendmentId, dto, user);
  }

  @Post('purchase-orders/amendments/:amendmentId/supplier-response')
  @Roles('supplier')
  supplierResponse(
    @Param('amendmentId', ParseUUIDPipe) amendmentId: string,
    @Body() dto: SupplierPoAmendmentResponseDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.amendments.supplierResponse(amendmentId, dto, user);
  }

  @Get('purchase-orders/amendments/:amendmentId/events')
  @Roles('buyer', 'platform_admin', 'supplier')
  amendmentEvents(
    @Param('amendmentId', ParseUUIDPipe) amendmentId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.changeHistory.listAmendmentEvents(amendmentId, user);
  }

  @Post('purchase-orders/amendments/:amendmentId/apply')
  @Roles('buyer', 'platform_admin')
  apply(
    @Param('amendmentId', ParseUUIDPipe) amendmentId: string,
    @Body() dto: ApplyPoAmendmentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.amendments.apply(amendmentId, dto, user);
  }
}
