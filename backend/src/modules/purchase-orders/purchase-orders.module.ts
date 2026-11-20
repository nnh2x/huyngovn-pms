import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeliveryLocation } from '../../database/entities/delivery-location.entity';
import { PurchaseOrderGeneration } from '../../database/entities/purchase-order-generation.entity';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import { SourcingEventAwardLine } from '../../database/entities/sourcing-event-award-line.entity';
import { SourcingEventAward } from '../../database/entities/sourcing-event-award.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import { PurchaseOrderConfirmationEvent } from '../../database/entities/purchase-order-confirmation-event.entity';
import { PurchaseOrderIssuedVersionLine } from '../../database/entities/purchase-order-issued-version-line.entity';
import { PurchaseOrderIssuedVersion } from '../../database/entities/purchase-order-issued-version.entity';
import { ApprovalInstancesModule } from '../approval-instances/approval-instances.module';
import { PoBudgetCommitmentsModule } from '../po-budget-commitments/po-budget-commitments.module';
import { PurchaseOrderConfirmationService } from './purchase-order-confirmation.service';
import { PurchaseOrderLifecycleService } from './purchase-order-lifecycle.service';
import { PurchaseOrdersController } from './purchase-orders.controller';
import { PurchaseOrdersService } from './purchase-orders.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PurchaseOrder,
      PurchaseOrderLine,
      PurchaseOrderGeneration,
      SourcingEvent,
      SourcingEventAward,
      SourcingEventAwardLine,
      SupplierQuotation,
      SupplierQuotationLine,
      DeliveryLocation,
      PurchaseOrderIssuedVersion,
      PurchaseOrderIssuedVersionLine,
      PurchaseOrderConfirmationEvent,
      ApprovalInstance,
    ]),
    CommonServicesModule,
    PoBudgetCommitmentsModule,
    ApprovalInstancesModule,
  ],
  controllers: [PurchaseOrdersController],
  providers: [
    PurchaseOrdersService,
    PurchaseOrderLifecycleService,
    PurchaseOrderConfirmationService,
  ],
  exports: [PurchaseOrdersService],
})
export class PurchaseOrdersModule {}
