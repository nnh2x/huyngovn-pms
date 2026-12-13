import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SourcingEventSupplierInvitation } from '../../database/entities/sourcing-event-supplier-invitation.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SupplierQuotationClarification } from '../../database/entities/supplier-quotation-clarification.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { SupplierQuotationLineDeliveryFee } from '../../database/entities/supplier-quotation-line-delivery-fee.entity';
import { SupplierQuotationVersionLine } from '../../database/entities/supplier-quotation-version-line.entity';
import { SupplierQuotationVersion } from '../../database/entities/supplier-quotation-version.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import { InAppNotification } from '../../database/entities/in-app-notification.entity';
import { SupplierQuotationNegotiation } from '../../database/entities/supplier-quotation-negotiation.entity';
import { SupplierQuotationNegotiationDeliveryFee } from '../../database/entities/supplier-quotation-negotiation-delivery-fee.entity';
import { SupplierQuotationNegotiationResponse } from '../../database/entities/supplier-quotation-negotiation-response.entity';
import { SupplierQuotationNegotiationResponseDeliveryFee } from '../../database/entities/supplier-quotation-negotiation-response-delivery-fee.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { InformationSurveyModule } from '../information-survey/information-survey.module';
import { ProcurementTermsModule } from '../procurement-terms/procurement-terms.module';
import { NegotiationTermRevision } from '../../database/entities/negotiation-term-revision.entity';
import { SupplierQuotationsController } from './supplier-quotations.controller';
import { SupplierQuotationsService } from './supplier-quotations.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SupplierQuotation,
      SupplierQuotationLine,
      SupplierQuotationLineDeliveryFee,
      SupplierQuotationVersion,
      SupplierQuotationVersionLine,
      SupplierQuotationClarification,
      SourcingEventSupplierInvitation,
      SourcingEvent,
      SourcingEventLine,
      InAppNotification,
      SupplierQuotationNegotiation,
      SupplierQuotationNegotiationDeliveryFee,
      SupplierQuotationNegotiationResponse,
      SupplierQuotationNegotiationResponseDeliveryFee,
      NegotiationTermRevision,
    ]),
    CommonServicesModule,
    InformationSurveyModule,
    ProcurementTermsModule,
  ],
  controllers: [SupplierQuotationsController],
  providers: [SupplierQuotationsService],
  exports: [SupplierQuotationsService],
})
export class SupplierQuotationsModule {}
