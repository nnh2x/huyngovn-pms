import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GoodsReceiptLine } from '../../database/entities/goods-receipt-line.entity';
import { GoodsReceipt } from '../../database/entities/goods-receipt.entity';
import { InvoiceMatchRunLine } from '../../database/entities/invoice-match-run-line.entity';
import { InvoiceMatchRun } from '../../database/entities/invoice-match-run.entity';
import { ProcurementConfig } from '../../database/entities/procurement-config.entity';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { SupplierInvoiceLine } from '../../database/entities/supplier-invoice-line.entity';
import { SupplierInvoice } from '../../database/entities/supplier-invoice.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { InvoiceMatchingController } from './invoice-matching.controller';
import { InvoiceMatchingService } from './invoice-matching.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SupplierInvoice,
      SupplierInvoiceLine,
      PurchaseOrderLine,
      GoodsReceipt,
      GoodsReceiptLine,
      InvoiceMatchRun,
      InvoiceMatchRunLine,
      ProcurementConfig,
    ]),
    CommonServicesModule,
  ],
  controllers: [InvoiceMatchingController],
  providers: [InvoiceMatchingService],
})
export class InvoiceMatchingModule {}
