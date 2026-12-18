import 'dotenv/config';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { PurchaseRequisitionLineRequirement } from './entities/purchase-requisition-line-requirement.entity';
import { QuotationLineRequirementResponse } from './entities/quotation-line-requirement-response.entity';
import { RfqLineRequirement } from './entities/rfq-line-requirement.entity';
import { RfqLineRequirementSource } from './entities/rfq-line-requirement-source.entity';
import { InformationTemplate } from './entities/information-template.entity';
import { InformationTemplateVersion } from './entities/information-template-version.entity';
import { InformationTemplateSection } from './entities/information-template-section.entity';
import { InformationFieldGuideAttachment } from './entities/information-field-guide-attachment.entity';
import { InformationTemplateField } from './entities/information-template-field.entity';
import { InformationRequest } from './entities/information-request.entity';
import { InformationRequestTarget } from './entities/information-request-target.entity';
import { InformationRequestItem } from './entities/information-request-item.entity';
import { InformationResponse } from './entities/information-response.entity';
import { InformationResponseVersion } from './entities/information-response-version.entity';
import { InformationResponseAnswer } from './entities/information-response-answer.entity';
import { InformationResponseAttachment } from './entities/information-response-attachment.entity';
import { InformationResponseReview } from './entities/information-response-review.entity';
import { InformationResponseComment } from './entities/information-response-comment.entity';
import { InformationRequestLink } from './entities/information-request-link.entity';
import { InformationActivityLog } from './entities/information-activity-log.entity';
import { InformationExportJob } from './entities/information-export-job.entity';
import { DemoTrialRequest } from './entities/demo-trial-request.entity';
import { AppBootstrap } from './entities/app-bootstrap.entity';
import { RefreshSession } from './entities/refresh-session.entity';
import { TenantMembership } from './entities/tenant-membership.entity';
import { Tenant } from './entities/tenant.entity';
import { TenantSeedRun } from './entities/tenant-seed-run.entity';
import { User } from './entities/user.entity';
import { AuditEvent } from './entities/audit-event.entity';
import { NumberSequence } from './entities/number-sequence.entity';
import { OutboxMessage } from './entities/outbox-message.entity';
import { InAppNotification } from './entities/in-app-notification.entity';
import { UserPreference } from './entities/user-preference.entity';
import { AiConversation } from './entities/ai-conversation.entity';
import { AiMessage } from './entities/ai-message.entity';
import { AiAgentRun } from './entities/ai-agent-run.entity';
import { AiToolExecution } from './entities/ai-tool-execution.entity';
import { StoredDocument } from './entities/stored-document.entity';
import { CompanyProfile } from './entities/company-profile.entity';
import { CompanyBankAccount } from './entities/company-bank-account.entity';
import { OrgUnit } from './entities/org-unit.entity';
import { EmployeeOrgMembership } from './entities/employee-org-membership.entity';
import { EmployeeProfile } from './entities/employee-profile.entity';
import { ApprovalDelegation } from './entities/approval-delegation.entity';
import { SupplierProfile } from './entities/supplier-profile.entity';
import { SupplierProfileCategory } from './entities/supplier-profile-category.entity';
import { SupplierContact } from './entities/supplier-contact.entity';
import { SupplierBankAccount } from './entities/supplier-bank-account.entity';
import { SupplierDocumentLink } from './entities/supplier-document-link.entity';
import { BuyerSupplierRelationship } from './entities/buyer-supplier-relationship.entity';
import { ItemCategory } from './entities/item-category.entity';
import { ItemMaster } from './entities/item-master.entity';
import { ItemMasterCategory } from './entities/item-master-category.entity';
import { UnitOfMeasure } from './entities/unit-of-measure.entity';
import { UomConversion } from './entities/uom-conversion.entity';
import { Currency } from './entities/currency.entity';
import { CurrencyExchangeRate } from './entities/currency-exchange-rate.entity';
import { DeliveryLocation } from './entities/delivery-location.entity';
import { PaymentMethod } from './entities/payment-method.entity';
import { ShippingMethod } from './entities/shipping-method.entity';
import { PaymentTerm } from './entities/payment-term.entity';
import { PaymentTermSchedule } from './entities/payment-term-schedule.entity';
import { DeliveryTerm } from './entities/delivery-term.entity';
import { NegotiationTermRevision } from './entities/negotiation-term-revision.entity';
import { ProcurementConfig } from './entities/procurement-config.entity';
import { FiscalYear } from './entities/fiscal-year.entity';
import { FiscalPeriod } from './entities/fiscal-period.entity';
import { CostCenterBudgetManager } from './entities/cost-center-budget-manager.entity';
import { CostCenterOrgUnit } from './entities/cost-center-org-unit.entity';
import { BudgetAccountPolicyRevision } from './entities/budget-account-policy-revision.entity';
import { BudgetAccount } from './entities/budget-account.entity';
import { BudgetAdjustmentLedgerEntry } from './entities/budget-adjustment-ledger-entry.entity';
import { BudgetAdjustmentRequest } from './entities/budget-adjustment-request.entity';
import { PrBudgetReservation } from './entities/pr-budget-reservation.entity';
import { PurchaseRequisitionAttachment } from './entities/purchase-requisition-attachment.entity';
import { PurchaseRequisitionLine } from './entities/purchase-requisition-line.entity';
import { PurchaseRequisitionLineDeliveryAllocation } from './entities/purchase-requisition-line-delivery-allocation.entity';
import { PurchaseRequisition } from './entities/purchase-requisition.entity';
import { PoBudgetCommitment } from './entities/po-budget-commitment.entity';
import { BudgetConsumption } from './entities/budget-consumption.entity';
import { BudgetRelease } from './entities/budget-release.entity';
import { BudgetLedgerEntry } from './entities/budget-ledger-entry.entity';
import { ApprovalWorkflowDefinition } from './entities/approval-workflow-definition.entity';
import { ApprovalWorkflowStep } from './entities/approval-workflow-step.entity';
import { ApprovalInstance } from './entities/approval-instance.entity';
import { ApprovalInstanceEvent } from './entities/approval-instance-event.entity';
import { ApprovalInstanceTask } from './entities/approval-instance-task.entity';
import { SourcingEvent } from './entities/sourcing-event.entity';
import { SourcingEventAttachment } from './entities/sourcing-event-attachment.entity';
import { SourcingEventSupplierInvitation } from './entities/sourcing-event-supplier-invitation.entity';
import { UserSourcingEventPin } from './entities/user-sourcing-event-pin.entity';
import { SourcingEvaluationCriterion } from './entities/sourcing-evaluation-criterion.entity';
import { SupplierQuotationEvaluationScore } from './entities/supplier-quotation-evaluation-score.entity';
import { SourcingEventAward } from './entities/sourcing-event-award.entity';
import { SourcingEventAwardLine } from './entities/sourcing-event-award-line.entity';
import { PurchaseOrder } from './entities/purchase-order.entity';
import { PurchaseOrderLine } from './entities/purchase-order-line.entity';
import { PurchaseOrderGeneration } from './entities/purchase-order-generation.entity';
import { PurchaseOrderDeliverySchedule } from './entities/purchase-order-delivery-schedule.entity';
import { PurchaseOrderIssuedVersion } from './entities/purchase-order-issued-version.entity';
import { PurchaseOrderIssuedVersionLine } from './entities/purchase-order-issued-version-line.entity';
import { GoodsReceiptLine } from './entities/goods-receipt-line.entity';
import { GoodsReceipt } from './entities/goods-receipt.entity';
import { GoodsReturnEvent } from './entities/goods-return-event.entity';
import { GoodsReturnLine } from './entities/goods-return-line.entity';
import { GoodsReturn } from './entities/goods-return.entity';
import { PoDeliveryShipmentLine } from './entities/po-delivery-shipment-line.entity';
import { PoDeliveryShipment } from './entities/po-delivery-shipment.entity';
import { InvoiceMatchRunLine } from './entities/invoice-match-run-line.entity';
import { InvoiceMatchRun } from './entities/invoice-match-run.entity';
import { SupplierInvoiceLine } from './entities/supplier-invoice-line.entity';
import { PaymentRequest } from './entities/payment-request.entity';
import { PoAmendmentEvent } from './entities/po-amendment-event.entity';
import { PoAmendmentRequestLine } from './entities/po-amendment-request-line.entity';
import { PoAmendmentRequest } from './entities/po-amendment-request.entity';
import { SupplierInvoice } from './entities/supplier-invoice.entity';
import { PurchaseOrderConfirmationEvent } from './entities/purchase-order-confirmation-event.entity';
import { SupplierQuotation } from './entities/supplier-quotation.entity';
import { SupplierQuotationLine } from './entities/supplier-quotation-line.entity';
import { SupplierQuotationLineDeliveryFee } from './entities/supplier-quotation-line-delivery-fee.entity';
import { SupplierQuotationNegotiation } from './entities/supplier-quotation-negotiation.entity';
import { SupplierQuotationNegotiationDeliveryFee } from './entities/supplier-quotation-negotiation-delivery-fee.entity';
import { SupplierQuotationNegotiationResponse } from './entities/supplier-quotation-negotiation-response.entity';
import { SupplierQuotationNegotiationResponseDeliveryFee } from './entities/supplier-quotation-negotiation-response-delivery-fee.entity';
import { SupplierQuotationAttachment } from './entities/supplier-quotation-attachment.entity';
import { SupplierQuotationClarification } from './entities/supplier-quotation-clarification.entity';
import { SupplierQuotationVersion } from './entities/supplier-quotation-version.entity';
import { SupplierQuotationVersionLine } from './entities/supplier-quotation-version-line.entity';
import { SourcingEventLine } from './entities/sourcing-event-line.entity';
import { CostCenter } from './entities/cost-center.entity';
const ssl =
  (process.env.DB_SSL ?? 'false') === 'true'
    ? { rejectUnauthorized: false }
    : false;
const databaseUrl = (process.env.DATABASE_URL ?? '').trim();

export const AppDataSource = new DataSource({
  ...(databaseUrl
    ? { type: 'postgres' as const, url: databaseUrl, ssl }
    : {
        type: 'postgres' as const,
        host: process.env.DB_HOST ?? 'localhost',
        port: Number(process.env.DB_PORT ?? 5432),
        username: process.env.DB_USERNAME ?? 'postgres',
        password: process.env.DB_PASSWORD ?? 'postgres',
        database: process.env.DB_NAME ?? 'pms',
        ssl,
      }),
  entities: [
    AppBootstrap,
    User,
    RefreshSession,
    Tenant,
    TenantSeedRun,
    TenantMembership,
    AuditEvent,
    NumberSequence,
    OutboxMessage,
    InAppNotification,
    UserPreference,
    AiConversation,
    AiMessage,
    AiAgentRun,
    AiToolExecution,
    StoredDocument,
    CompanyProfile,
    CompanyBankAccount,
    OrgUnit,
    EmployeeOrgMembership,
    EmployeeProfile,
    ApprovalDelegation,
    SupplierProfile,
    SupplierProfileCategory,
    SupplierContact,
    SupplierBankAccount,
    SupplierDocumentLink,
    BuyerSupplierRelationship,
    ItemCategory,
    ItemMaster,
    ItemMasterCategory,
    UnitOfMeasure,
    UomConversion,
    Currency,
    CurrencyExchangeRate,
    DeliveryLocation,
    PaymentMethod,
    ShippingMethod,
    PaymentTerm,
    PaymentTermSchedule,
    DeliveryTerm,
    NegotiationTermRevision,
    ProcurementConfig,
    FiscalYear,
    FiscalPeriod,
    CostCenter,
    CostCenterOrgUnit,
    CostCenterBudgetManager,
    BudgetAccount,
    BudgetAccountPolicyRevision,
    BudgetAdjustmentRequest,
    BudgetAdjustmentLedgerEntry,
    PurchaseRequisition,
    PurchaseRequisitionAttachment,
    PurchaseRequisitionLine,
    PurchaseRequisitionLineDeliveryAllocation,
    PrBudgetReservation,
    PoBudgetCommitment,
    BudgetConsumption,
    BudgetRelease,
    BudgetLedgerEntry,
    ApprovalWorkflowDefinition,
    ApprovalWorkflowStep,
    ApprovalInstance,
    ApprovalInstanceEvent,
    ApprovalInstanceTask,
    SourcingEvent,
    SourcingEventLine,
    SourcingEventAttachment,
    SourcingEventSupplierInvitation,
    UserSourcingEventPin,
    SourcingEvaluationCriterion,
    SupplierQuotationEvaluationScore,
    SourcingEventAward,
    SourcingEventAwardLine,
    PurchaseOrder,
    PurchaseOrderLine,
    PurchaseOrderGeneration,
    PurchaseOrderDeliverySchedule,
    PurchaseOrderIssuedVersion,
    PurchaseOrderIssuedVersionLine,
    PurchaseOrderConfirmationEvent,
    PoDeliveryShipment,
    PoDeliveryShipmentLine,
    GoodsReceipt,
    GoodsReceiptLine,
    GoodsReturn,
    GoodsReturnLine,
    GoodsReturnEvent,
    SupplierInvoice,
    SupplierInvoiceLine,
    PaymentRequest,
    PoAmendmentRequest,
    PoAmendmentRequestLine,
    PoAmendmentEvent,
    InvoiceMatchRun,
    InvoiceMatchRunLine,
    SupplierQuotation,
    SupplierQuotationLine,
    SupplierQuotationLineDeliveryFee,
    SupplierQuotationNegotiation,
    SupplierQuotationNegotiationDeliveryFee,
    SupplierQuotationNegotiationResponse,
    SupplierQuotationNegotiationResponseDeliveryFee,
    SupplierQuotationAttachment,
    SupplierQuotationClarification,
    SupplierQuotationVersion,
    SupplierQuotationVersionLine,
    InformationTemplate,
    InformationTemplateVersion,
    InformationTemplateSection,
    InformationTemplateField,
    InformationFieldGuideAttachment,
    PurchaseRequisitionLineRequirement,
    RfqLineRequirement,
    RfqLineRequirementSource,
    QuotationLineRequirementResponse,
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
    DemoTrialRequest,
  ],
  // Works for ts-node (src/**/*.ts) and compiled prod (dist/**/*.js).
  migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
  migrationsTableName: 'typeorm_migrations',
});
