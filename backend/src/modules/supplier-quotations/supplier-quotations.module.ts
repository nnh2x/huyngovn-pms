import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SourcingEventSupplierInvitation } from '../../database/entities/sourcing-event-supplier-invitation.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { SupplierQuotationsController } from './supplier-quotations.controller';
import { SupplierQuotationsService } from './supplier-quotations.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SupplierQuotation,
      SupplierQuotationLine,
      SourcingEventSupplierInvitation,
      SourcingEvent,
      SourcingEventLine,
    ]),
    CommonServicesModule,
  ],
  controllers: [SupplierQuotationsController],
  providers: [SupplierQuotationsService],
})
export class SupplierQuotationsModule {}
