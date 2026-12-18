import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeliveryLocation } from '../../database/entities/delivery-location.entity';
import { PurchaseOrderGeneration } from '../../database/entities/purchase-order-generation.entity';
import { PurchaseOrderDeliverySchedule } from '../../database/entities/purchase-order-delivery-schedule.entity';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import { SourcingEventAwardLine } from '../../database/entities/sourcing-event-award-line.entity';
import { SourcingEventAward } from '../../database/entities/sourcing-event-award.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import { GoodsReceiptLine } from '../../database/entities/goods-receipt-line.entity';
import { GoodsReceipt } from '../../database/entities/goods-receipt.entity';
import { GoodsReturnEvent } from '../../database/entities/goods-return-event.entity';
import { GoodsReturnLine } from '../../database/entities/goods-return-line.entity';
import { GoodsReturn } from '../../database/entities/goods-return.entity';
import { PoDeliveryShipmentLine } from '../../database/entities/po-delivery-shipment-line.entity';
import { PoDeliveryShipment } from '../../database/entities/po-delivery-shipment.entity';
import { ProcurementConfig } from '../../database/entities/procurement-config.entity';
import { PurchaseOrderConfirmationEvent } from '../../database/entities/purchase-order-confirmation-event.entity';
import { PurchaseOrderIssuedVersionLine } from '../../database/entities/purchase-order-issued-version-line.entity';
import { PurchaseOrderIssuedVersion } from '../../database/entities/purchase-order-issued-version.entity';
import { PoAmendmentEvent } from '../../database/entities/po-amendment-event.entity';
import { PoAmendmentRequestLine } from '../../database/entities/po-amendment-request-line.entity';
import { PoAmendmentRequest } from '../../database/entities/po-amendment-request.entity';
import { PaymentRequest } from '../../database/entities/payment-request.entity';
import { SupplierInvoice } from '../../database/entities/supplier-invoice.entity';
import { ApprovalInstancesModule } from '../approval-instances/approval-instances.module';
import { PoBudgetCommitmentsModule } from '../po-budget-commitments/po-budget-commitments.module';
import { SupplierInvoicesModule } from '../supplier-invoices/supplier-invoices.module';
import { PurchaseOrderConfirmationService } from './purchase-order-confirmation.service';
import { PurchaseOrderLifecycleService } from './purchase-order-lifecycle.service';
import { DeliveryShipmentsController } from './delivery-shipments.controller';
import { GoodsReceiptsController } from './goods-receipts.controller';
import { GoodsReceiptsService } from './goods-receipts.service';
import { GoodsReturnsController } from './goods-returns.controller';
import { GoodsReturnsService } from './goods-returns.service';
import { PoDeliveryShipmentsService } from './po-delivery-shipments.service';
import { PurchaseOrdersController } from './purchase-orders.controller';
import { PurchaseOrdersService } from './purchase-orders.service';
import { ProcurementTermsModule } from '../procurement-terms/procurement-terms.module';
import { PoAmendmentsController } from './po-amendments.controller';
import { PoAmendmentsService } from './po-amendments.service';
import { PurchaseOrderCancellationService } from './purchase-order-cancellation.service';
import { PoChangeHistoryService } from './po-change-history.service';
import { BudgetRelease } from '../../database/entities/budget-release.entity';
import { PoBudgetCommitment } from '../../database/entities/po-budget-commitment.entity';
import { Currency } from '../../database/entities/currency.entity';
import { CurrencyExchangeRate } from '../../database/entities/currency-exchange-rate.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { BuyerSupplierRelationship } from '../../database/entities/buyer-supplier-relationship.entity';
import { PurchaseRequisitionLineDeliveryAllocation } from '../../database/entities/purchase-requisition-line-delivery-allocation.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PurchaseOrder,
      PurchaseOrderLine,
      PurchaseOrderGeneration,
      PurchaseOrderDeliverySchedule,
      SourcingEvent,
      SourcingEventAward,
      SourcingEventAwardLine,
      SupplierQuotation,
      SupplierQuotationLine,
      DeliveryLocation,
      PurchaseOrderIssuedVersion,
      PurchaseOrderIssuedVersionLine,
      PurchaseOrderConfirmationEvent,
      PoDeliveryShipment,
      PoDeliveryShipmentLine,
      GoodsReceipt,
      GoodsReceiptLine,
      GoodsReturn,
      GoodsReturnLine,
      GoodsReturnEvent,
      ProcurementConfig,
      ApprovalInstance,
      PoAmendmentRequest,
      PoAmendmentRequestLine,
      PoAmendmentEvent,
      SupplierInvoice,
      PaymentRequest,
      PoBudgetCommitment,
      BudgetRelease,
      Currency,
      CurrencyExchangeRate,
      PurchaseRequisition,
      PurchaseRequisitionLine,
      BuyerSupplierRelationship,
      PurchaseRequisitionLineDeliveryAllocation,
    ]),
    CommonServicesModule,
    PoBudgetCommitmentsModule,
    ApprovalInstancesModule,
    SupplierInvoicesModule,
    ProcurementTermsModule,
  ],
  controllers: [
    PurchaseOrdersController,
    DeliveryShipmentsController,
    GoodsReceiptsController,
    GoodsReturnsController,
    PoAmendmentsController,
  ],
  providers: [
    PurchaseOrdersService,
    PurchaseOrderLifecycleService,
    PurchaseOrderConfirmationService,
    PoDeliveryShipmentsService,
    GoodsReceiptsService,
    GoodsReturnsService,
    PoAmendmentsService,
    PurchaseOrderCancellationService,
    PoChangeHistoryService,
  ],
  exports: [PurchaseOrdersService],
})
export class PurchaseOrdersModule {}
