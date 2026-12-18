import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
import { CreateDeliveryShipmentDto } from './dto/create-delivery-shipment.dto';
import { CreateGoodsReceiptDto } from './dto/create-goods-receipt.dto';
import { GoodsReceiptsService } from './goods-receipts.service';
import { GoodsReturnsService } from './goods-returns.service';
import { PoDeliveryShipmentsService } from './po-delivery-shipments.service';
import { PurchaseOrderConfirmationService } from './purchase-order-confirmation.service';
import { PurchaseOrderLifecycleService } from './purchase-order-lifecycle.service';
import { CreateSupplierInvoiceDto } from '../supplier-invoices/dto/create-supplier-invoice.dto';
import { SupplierInvoicesService } from '../supplier-invoices/supplier-invoices.service';
import { PurchaseOrdersService } from './purchase-orders.service';
import {
  CancelPurchaseOrderDto,
  CreatePoAmendmentDto,
} from './dto/create-po-amendment.dto';
import { PoAmendmentsService } from './po-amendments.service';
import { PurchaseOrderCancellationService } from './purchase-order-cancellation.service';
import { PoChangeHistoryService } from './po-change-history.service';
import { ListPurchaseOrdersQueryDto } from './dto/list-purchase-orders-query.dto';
import { CreatePurchaseOrderFromPrDto } from './dto/create-purchase-order-from-pr.dto';

@ApiTags('purchase-orders')
@ApiBearerAuth()
@Controller('purchase-orders')
export class PurchaseOrdersController {
  constructor(
    private readonly service: PurchaseOrdersService,
    private readonly budget: PoBudgetCommitmentsService,
    private readonly lifecycle: PurchaseOrderLifecycleService,
    private readonly confirmation: PurchaseOrderConfirmationService,
    private readonly deliveryShipments: PoDeliveryShipmentsService,
    private readonly goodsReceipts: GoodsReceiptsService,
    private readonly goodsReturns: GoodsReturnsService,
    private readonly supplierInvoices: SupplierInvoicesService,
    private readonly poAmendments: PoAmendmentsService,
    private readonly poCancellation: PurchaseOrderCancellationService,
    private readonly poChangeHistory: PoChangeHistoryService,
  ) {}

  @Get('mine')
  @Roles('supplier')
  listMine(@CurrentUser() user: RequestUser) {
    return this.service.listForSupplier(user);
  }

  @Get()
  @Roles('buyer', 'platform_admin')
  list(
    @Query() query: ListPurchaseOrdersQueryDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.list(
      user,
      query.page ?? 1,
      query.limit ?? 20,
      query.search,
    );
  }

  @Post('from-pr/:id')
  @Roles('buyer', 'platform_admin')
  createFromPr(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreatePurchaseOrderFromPrDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.createFromPr(id, dto, user);
  }

  @Get(':id')
  @Roles('buyer', 'platform_admin', 'supplier')
  async get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    if (user.role === 'buyer' || user.role === 'platform_admin') {
      await this.lifecycle.refreshApprovalSync(id, user);
    }
    return this.service.get(id, user);
  }

  @Get(':id/source-documents')
  @Roles('buyer', 'platform_admin')
  sourceDocuments(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.listSourceDocuments(id, user);
  }

  @Get(':id/delivery-schedules')
  @Roles('buyer', 'platform_admin', 'supplier')
  deliverySchedules(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.listDeliverySchedules(id, user);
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

  @Post(':id/delivery-shipments')
  @Roles('buyer', 'platform_admin', 'supplier')
  createDeliveryShipment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateDeliveryShipmentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.deliveryShipments.create(id, dto, user);
  }

  @Get(':id/delivery-shipments')
  @Roles('buyer', 'platform_admin', 'supplier')
  listDeliveryShipments(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.deliveryShipments.listForPurchaseOrder(id, user);
  }

  @Post(':id/goods-receipts')
  @Roles('buyer', 'platform_admin')
  createGoodsReceipt(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateGoodsReceiptDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.goodsReceipts.create(id, dto, user);
  }

  @Get(':id/goods-receipts')
  @Roles('buyer', 'platform_admin')
  listGoodsReceipts(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.goodsReceipts.listForPurchaseOrder(id, user);
  }

  @Get(':id/goods-returns')
  @Roles('buyer', 'platform_admin')
  listGoodsReturns(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.goodsReturns.listForPurchaseOrder(id, user);
  }

  @Post(':id/supplier-invoices')
  @Roles('supplier')
  createSupplierInvoice(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateSupplierInvoiceDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.supplierInvoices.createForPurchaseOrder(id, dto, user);
  }

  @Get(':id/supplier-invoices')
  @Roles('buyer', 'platform_admin')
  listSupplierInvoices(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.supplierInvoices.listForPurchaseOrder(id, user);
  }

  @Post(':id/amendments')
  @Roles('buyer', 'platform_admin')
  createAmendment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreatePoAmendmentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.poAmendments.create(id, dto, user);
  }

  @Get(':id/change-history')
  @Roles('buyer', 'platform_admin', 'supplier')
  changeHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.poChangeHistory.getChangeHistory(id, user);
  }

  @Get(':id/amendments')
  @Roles('buyer', 'platform_admin')
  listAmendments(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.poAmendments.listForPurchaseOrder(id, user);
  }

  @Post(':id/cancel')
  @Roles('buyer', 'platform_admin')
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelPurchaseOrderDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.poCancellation.cancel(id, dto, user);
  }
}
