import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PoDeliveryShipment } from '../../database/entities/po-delivery-shipment.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { ProcurementDashboardController } from './procurement-dashboard.controller';
import { ProcurementDashboardService } from './procurement-dashboard.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PurchaseRequisition,
      PurchaseRequisitionLine,
      PurchaseOrder,
      SourcingEvent,
      PoDeliveryShipment,
    ]),
  ],
  controllers: [ProcurementDashboardController],
  providers: [ProcurementDashboardService],
})
export class ProcurementDashboardModule {}
