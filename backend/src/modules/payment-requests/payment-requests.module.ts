import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentRequest } from '../../database/entities/payment-request.entity';
import { SupplierInvoice } from '../../database/entities/supplier-invoice.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { PaymentRequestsController } from './payment-requests.controller';
import { PaymentRequestsService } from './payment-requests.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([PaymentRequest, SupplierInvoice]),
    CommonServicesModule,
  ],
  controllers: [PaymentRequestsController],
  providers: [PaymentRequestsService],
  exports: [PaymentRequestsService],
})
export class PaymentRequestsModule {}
