import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import { SourcingEventAttachment } from '../../database/entities/sourcing-event-attachment.entity';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { StoredDocument } from '../../database/entities/stored-document.entity';
import { BuyerSupplierRelationship } from '../../database/entities/buyer-supplier-relationship.entity';
import { SourcingEventSupplierInvitation } from '../../database/entities/sourcing-event-supplier-invitation.entity';
import { SourcingEventAwardLine } from '../../database/entities/sourcing-event-award-line.entity';
import { SourcingEventAward } from '../../database/entities/sourcing-event-award.entity';
import { SourcingEvaluationCriterion } from '../../database/entities/sourcing-evaluation-criterion.entity';
import { SupplierQuotationEvaluationScore } from '../../database/entities/supplier-quotation-evaluation-score.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import { SupplierQuotationVersion } from '../../database/entities/supplier-quotation-version.entity';
import { SupplierQuotationVersionLine } from '../../database/entities/supplier-quotation-version-line.entity';
import { SupplierQuotationNegotiation } from '../../database/entities/supplier-quotation-negotiation.entity';
import { SupplierQuotationNegotiationResponse } from '../../database/entities/supplier-quotation-negotiation-response.entity';
import { SupplierQuotationLineDeliveryFee } from '../../database/entities/supplier-quotation-line-delivery-fee.entity';
import { SupplierQuotationNegotiationDeliveryFee } from '../../database/entities/supplier-quotation-negotiation-delivery-fee.entity';
import { SupplierQuotationNegotiationResponseDeliveryFee } from '../../database/entities/supplier-quotation-negotiation-response-delivery-fee.entity';
import { User } from '../../database/entities/user.entity';
import { UserSourcingEventPin } from '../../database/entities/user-sourcing-event-pin.entity';
import { EmployeeProfile } from '../../database/entities/employee-profile.entity';
import { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import { ApprovalInstanceEvent } from '../../database/entities/approval-instance-event.entity';
import { PrBudgetReservation } from '../../database/entities/pr-budget-reservation.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { ApprovalInstancesModule } from '../approval-instances/approval-instances.module';
import { ApprovalWorkflowsModule } from '../approval-workflows/approval-workflows.module';
import { PurchaseOrdersModule } from '../purchase-orders/purchase-orders.module';
import { InformationSurveyModule } from '../information-survey/information-survey.module';
import { ProcurementTermsModule } from '../procurement-terms/procurement-terms.module';
import { SourcingEventInvitationsController } from './sourcing-event-invitations.controller';
import { SourcingEventInvitationsService } from './sourcing-event-invitations.service';
import { SourcingEventsController } from './sourcing-events.controller';
import { SourcingEvaluationService } from './sourcing-evaluation.service';
import { SourcingAwardService } from './sourcing-award.service';
import { SourcingAwardRecommendationService } from './sourcing-award-recommendation.service';
import { SourcingQuotationComparisonService } from './sourcing-quotation-comparison.service';
import { SourcingEventsService } from './sourcing-events.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SourcingEvent,
      SourcingEventLine,
      SourcingEventAttachment,
      PurchaseRequisition,
      PurchaseRequisitionLine,
      StoredDocument,
      BuyerSupplierRelationship,
      SourcingEventSupplierInvitation,
      SourcingEvaluationCriterion,
      SourcingEventAward,
      SourcingEventAwardLine,
      SupplierQuotation,
      SupplierQuotationLine,
      SupplierQuotationEvaluationScore,
      SupplierQuotationVersion,
      SupplierQuotationVersionLine,
      SupplierQuotationNegotiation,
      SupplierQuotationNegotiationResponse,
      SupplierQuotationLineDeliveryFee,
      SupplierQuotationNegotiationDeliveryFee,
      SupplierQuotationNegotiationResponseDeliveryFee,
      User,
      EmployeeProfile,
      UserSourcingEventPin,
      ApprovalInstance,
      ApprovalInstanceEvent,
      PrBudgetReservation,
    ]),
    CommonServicesModule,
    ApprovalInstancesModule,
    ApprovalWorkflowsModule,
    PurchaseOrdersModule,
    InformationSurveyModule,
    ProcurementTermsModule,
  ],
  controllers: [SourcingEventsController, SourcingEventInvitationsController],
  providers: [
    SourcingEventsService,
    SourcingEventInvitationsService,
    SourcingEvaluationService,
    SourcingQuotationComparisonService,
    SourcingAwardService,
    SourcingAwardRecommendationService,
  ],
  exports: [
    SourcingEventsService,
    SourcingEventInvitationsService,
    SourcingEvaluationService,
    SourcingQuotationComparisonService,
    SourcingAwardService,
    SourcingAwardRecommendationService,
  ],
})
export class SourcingEventsModule {}
