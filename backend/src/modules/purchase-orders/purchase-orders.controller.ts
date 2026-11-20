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
import {
  IssuePurchaseOrderDto,
  SubmitPurchaseOrderDto,
} from './dto/submit-purchase-order.dto';
import {
  BuyerPoConfirmationRespondDto,
  SupplierPoConfirmationDto,
} from './dto/supplier-po-confirmation.dto';
import { PurchaseOrderConfirmationService } from './purchase-order-confirmation.service';
import { PurchaseOrderLifecycleService } from './purchase-order-lifecycle.service';
import { PurchaseOrdersService } from './purchase-orders.service';

@ApiTags('purchase-orders')
@ApiBearerAuth()
@Controller('purchase-orders')
export class PurchaseOrdersController {
  constructor(
    private readonly service: PurchaseOrdersService,
    private readonly budget: PoBudgetCommitmentsService,
    private readonly lifecycle: PurchaseOrderLifecycleService,
    private readonly confirmation: PurchaseOrderConfirmationService,
  ) {}

  @Get(':id')
  @Roles('buyer', 'platform_admin', 'supplier')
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

  @Post(':id/submit')
  @Roles('buyer', 'platform_admin')
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitPurchaseOrderDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.lifecycle.submit(id, dto, user);
  }

  @Post(':id/issue')
  @Roles('buyer', 'platform_admin')
  issue(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: IssuePurchaseOrderDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.lifecycle.issue(id, dto, user);
  }

  @Get(':id/issued-snapshot')
  @Roles('buyer', 'platform_admin', 'supplier')
  issuedSnapshot(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.lifecycle.getIssuedSnapshot(id, user);
  }

  @Post(':id/supplier-confirmation')
  @Roles('supplier')
  supplierConfirmation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SupplierPoConfirmationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.confirmation.supplierAction(id, dto, user);
  }

  @Post(':id/confirmation/respond')
  @Roles('buyer', 'platform_admin')
  buyerConfirmationRespond(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BuyerPoConfirmationRespondDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.confirmation.buyerRespond(id, dto, user);
  }

  @Get(':id/confirmation-events')
  @Roles('buyer', 'platform_admin', 'supplier')
  confirmationEvents(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.confirmation.listEvents(id, user);
  }
}
