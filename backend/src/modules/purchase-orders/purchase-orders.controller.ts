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
import { PoBudgetCommitmentsService } from '../po-budget-commitments/po-budget-commitments.service';
import { CommitPurchaseOrderBudgetDto } from './dto/commit-purchase-order-budget.dto';
import { PurchaseOrdersService } from './purchase-orders.service';

@ApiTags('purchase-orders')
@ApiBearerAuth()
@Controller('purchase-orders')
export class PurchaseOrdersController {
  constructor(
    private readonly service: PurchaseOrdersService,
    private readonly budget: PoBudgetCommitmentsService,
  ) {}

  @Get(':id')
  @Roles('buyer', 'platform_admin')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.get(id, user);
  }

  @Post(':id/commit-budget')
  @Roles('buyer', 'platform_admin')
  commitBudget(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommitPurchaseOrderBudgetDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.budget.commitFromPurchaseOrder(id, dto, user);
  }

  @Get(':id/budget-commitments')
  @Roles('buyer', 'platform_admin')
  listBudgetCommitments(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.budget.listForPurchaseOrder(id, user);
  }
}
