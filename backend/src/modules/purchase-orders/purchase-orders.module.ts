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
import { PoBudgetCommitmentsModule } from '../po-budget-commitments/po-budget-commitments.module';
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
    ]),
    CommonServicesModule,
    PoBudgetCommitmentsModule,
  ],
  controllers: [PurchaseOrdersController],
  providers: [PurchaseOrdersService],
  exports: [PurchaseOrdersService],
})
export class PurchaseOrdersModule {}
