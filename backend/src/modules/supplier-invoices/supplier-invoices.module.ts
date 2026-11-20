import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import { SupplierInvoiceLine } from '../../database/entities/supplier-invoice-line.entity';
import { SupplierInvoice } from '../../database/entities/supplier-invoice.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { PaymentRequestsModule } from '../payment-requests/payment-requests.module';
import { SupplierInvoicesController } from './supplier-invoices.controller';
import { SupplierInvoicesService } from './supplier-invoices.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SupplierInvoice,
      SupplierInvoiceLine,
      PurchaseOrder,
      PurchaseOrderLine,
    ]),
    CommonServicesModule,
    PaymentRequestsModule,
  ],
  controllers: [SupplierInvoicesController],
  providers: [SupplierInvoicesService],
  exports: [SupplierInvoicesService],
})
export class SupplierInvoicesModule {}
