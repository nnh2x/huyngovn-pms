import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CostCenter } from '../../database/entities/cost-center.entity';
import { EmployeeOrgMembership } from '../../database/entities/employee-org-membership.entity';
import { ItemCategory } from '../../database/entities/item-category.entity';
import { ItemMaster } from '../../database/entities/item-master.entity';
import { InformationActivityLog } from '../../database/entities/information-activity-log.entity';
import { InformationExportJob } from '../../database/entities/information-export-job.entity';
import { InformationRequest } from '../../database/entities/information-request.entity';
import { InformationRequestItem } from '../../database/entities/information-request-item.entity';
import { InformationRequestLink } from '../../database/entities/information-request-link.entity';
import { InformationRequestTarget } from '../../database/entities/information-request-target.entity';
import { InformationResponse } from '../../database/entities/information-response.entity';
import { InformationResponseAnswer } from '../../database/entities/information-response-answer.entity';
import { InformationResponseAttachment } from '../../database/entities/information-response-attachment.entity';
import { InformationResponseComment } from '../../database/entities/information-response-comment.entity';
import { InformationResponseReview } from '../../database/entities/information-response-review.entity';
import { InformationResponseVersion } from '../../database/entities/information-response-version.entity';
import { InformationTemplate } from '../../database/entities/information-template.entity';
import { InformationFieldGuideAttachment } from '../../database/entities/information-field-guide-attachment.entity';
import { PurchaseRequisitionLineRequirement } from '../../database/entities/purchase-requisition-line-requirement.entity';
import { QuotationLineRequirementResponse } from '../../database/entities/quotation-line-requirement-response.entity';
import { RfqLineRequirement } from '../../database/entities/rfq-line-requirement.entity';
import { RfqLineRequirementSource } from '../../database/entities/rfq-line-requirement-source.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { InformationTemplateField } from '../../database/entities/information-template-field.entity';
import { InformationTemplateSection } from '../../database/entities/information-template-section.entity';
import { InformationTemplateVersion } from '../../database/entities/information-template-version.entity';
import { InAppNotification } from '../../database/entities/in-app-notification.entity';
import { OrgUnit } from '../../database/entities/org-unit.entity';
import { SupplierProfile } from '../../database/entities/supplier-profile.entity';
import { User } from '../../database/entities/user.entity';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue-names';
import { S3ObjectStorage } from '../../infrastructure/storage/s3-object-storage.service';
import { registerQueue } from '../../infrastructure/queue/register-queue';
import { CommonServicesModule } from '../common-services/common-services.module';
import { InformationAnalyticsController } from './information-analytics.controller';
import { InformationRequestsController } from './information-requests.controller';
import { InformationResponsesController } from './information-responses.controller';
import { InformationTemplatesController } from './information-templates.controller';
import { RfqRequirementsController } from './rfq-requirements.controller';
import { InformationAccessService } from './services/information-access.service';
import { InformationAiService } from './services/information-ai.service';
import { InformationAnalyticsService } from './services/information-analytics.service';
import { InformationAttachmentsService } from './services/information-attachments.service';
import { InformationDirectoryService } from './services/information-directory.service';
import { InformationExportsService } from './services/information-exports.service';
import { InformationIntegrationService } from './services/information-integration.service';
import { InformationRequestsService } from './services/information-requests.service';
import { InformationResponsesService } from './services/information-responses.service';
import { InformationReviewsService } from './services/information-reviews.service';
import { InformationTemplatesService } from './services/information-templates.service';
import { RfqRequirementsService } from './services/rfq-requirements.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      InformationTemplate,
      InformationTemplateVersion,
      InformationTemplateSection,
      InformationTemplateField,
      InformationFieldGuideAttachment,
      PurchaseRequisitionLineRequirement,
      RfqLineRequirement,
      RfqLineRequirementSource,
      QuotationLineRequirementResponse,
      SupplierQuotation,
      SupplierQuotationLine,
      PurchaseRequisition,
      PurchaseRequisitionLine,
      SourcingEvent,
      SourcingEventLine,
      InformationRequest,
      InformationRequestTarget,
      InformationRequestItem,
      InformationResponse,
      InformationResponseVersion,
      InformationResponseAnswer,
      InformationResponseAttachment,
      InformationResponseReview,
      InformationResponseComment,
      InformationRequestLink,
      InformationActivityLog,
      InformationExportJob,
      InAppNotification,
      User,
      SupplierProfile,
      ItemMaster,
      ItemCategory,
      OrgUnit,
      CostCenter,
      EmployeeOrgMembership,
    ]),
    CommonServicesModule,
    registerQueue(QUEUE_NAMES.informationExports),
  ],
  controllers: [
    InformationTemplatesController,
    RfqRequirementsController,
    InformationRequestsController,
    InformationResponsesController,
    InformationAnalyticsController,
  ],
  providers: [
    S3ObjectStorage,
    InformationAccessService,
    InformationTemplatesService,
    RfqRequirementsService,
    InformationRequestsService,
    InformationResponsesService,
    InformationAttachmentsService,
    InformationReviewsService,
    InformationAnalyticsService,
    InformationExportsService,
    InformationDirectoryService,
    InformationIntegrationService,
    InformationAiService,
  ],
  exports: [
    RfqRequirementsService,
    InformationTemplatesService,
    InformationRequestsService,
    InformationResponsesService,
    InformationExportsService,
  ],
})
export class InformationSurveyModule {}
