import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { CreatePurchaseRequisitionDto } from './dto/create-purchase-requisition.dto';
import { ListPurchaseRequisitionsQueryDto } from './dto/list-purchase-requisitions-query.dto';
import { ReplacePurchaseRequisitionLinesDto } from './dto/replace-purchase-requisition-lines.dto';
import { SubmitPurchaseRequisitionDto } from './dto/submit-purchase-requisition.dto';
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

  @Get(':id')
  @Roles('buyer', 'platform_admin')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.get(id, user);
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
    @CurrentUser() user: RequestUser,
  ) {
    return this.prs.release(id, 'cancel', user);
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
