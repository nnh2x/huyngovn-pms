import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeliveryTerm } from '../../database/entities/delivery-term.entity';
import { NegotiationTermRevision } from '../../database/entities/negotiation-term-revision.entity';
import { PaymentMethod } from '../../database/entities/payment-method.entity';
import { PaymentTerm } from '../../database/entities/payment-term.entity';
import { PaymentTermSchedule } from '../../database/entities/payment-term-schedule.entity';
import { ShippingMethod } from '../../database/entities/shipping-method.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { ProcurementTermsController } from './procurement-terms.controller';
import { ProcurementTermsService } from './procurement-terms.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PaymentMethod,
      ShippingMethod,
      PaymentTerm,
      PaymentTermSchedule,
      DeliveryTerm,
      NegotiationTermRevision,
    ]),
    CommonServicesModule,
  ],
  controllers: [ProcurementTermsController],
  providers: [ProcurementTermsService],
  exports: [ProcurementTermsService],
})
export class ProcurementTermsModule {}
