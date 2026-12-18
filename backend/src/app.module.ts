import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';
import configuration from './config/configuration';
import { validateEnv } from './config/env.validation';
import { AppBootstrap } from './database/entities/app-bootstrap.entity';
import { RefreshSession } from './database/entities/refresh-session.entity';
import { TenantMembership } from './database/entities/tenant-membership.entity';
import { Tenant } from './database/entities/tenant.entity';
import { TenantSeedRun } from './database/entities/tenant-seed-run.entity';
import { User } from './database/entities/user.entity';
import { AuditEvent } from './database/entities/audit-event.entity';
import { NumberSequence } from './database/entities/number-sequence.entity';
import { OutboxMessage } from './database/entities/outbox-message.entity';
import { InAppNotification } from './database/entities/in-app-notification.entity';
import { UserPreference } from './database/entities/user-preference.entity';
import { AiConversation } from './database/entities/ai-conversation.entity';
import { AiMessage } from './database/entities/ai-message.entity';
import { AiAgentRun } from './database/entities/ai-agent-run.entity';
import { AiToolExecution } from './database/entities/ai-tool-execution.entity';
import { StoredDocument } from './database/entities/stored-document.entity';
import { CompanyProfile } from './database/entities/company-profile.entity';
import { CompanyBankAccount } from './database/entities/company-bank-account.entity';
import { OrgUnit } from './database/entities/org-unit.entity';
import { EmployeeOrgMembership } from './database/entities/employee-org-membership.entity';
import { EmployeeProfile } from './database/entities/employee-profile.entity';
import { ApprovalDelegation } from './database/entities/approval-delegation.entity';
import { SupplierProfile } from './database/entities/supplier-profile.entity';
import { SupplierProfileCategory } from './database/entities/supplier-profile-category.entity';
import { SupplierContact } from './database/entities/supplier-contact.entity';
import { SupplierBankAccount } from './database/entities/supplier-bank-account.entity';
import { SupplierDocumentLink } from './database/entities/supplier-document-link.entity';
import { BuyerSupplierRelationship } from './database/entities/buyer-supplier-relationship.entity';
import { ItemCategory } from './database/entities/item-category.entity';
import { ItemMaster } from './database/entities/item-master.entity';
import { ItemMasterCategory } from './database/entities/item-master-category.entity';
import { UnitOfMeasure } from './database/entities/unit-of-measure.entity';
import { UomConversion } from './database/entities/uom-conversion.entity';
import { Currency } from './database/entities/currency.entity';
import { CurrencyExchangeRate } from './database/entities/currency-exchange-rate.entity';
import { DeliveryLocation } from './database/entities/delivery-location.entity';
import { PaymentMethod } from './database/entities/payment-method.entity';
import { ShippingMethod } from './database/entities/shipping-method.entity';
import { PaymentTerm } from './database/entities/payment-term.entity';
import { PaymentTermSchedule } from './database/entities/payment-term-schedule.entity';
import { DeliveryTerm } from './database/entities/delivery-term.entity';
import { NegotiationTermRevision } from './database/entities/negotiation-term-revision.entity';
import { ProcurementConfig } from './database/entities/procurement-config.entity';
import { FiscalYear } from './database/entities/fiscal-year.entity';
import { FiscalPeriod } from './database/entities/fiscal-period.entity';
import { CostCenterBudgetManager } from './database/entities/cost-center-budget-manager.entity';
import { CostCenterOrgUnit } from './database/entities/cost-center-org-unit.entity';
import { CostCenter } from './database/entities/cost-center.entity';
import { HealthModule } from './health/health.module';
import { StorageModule } from './modules/storage/storage.module';
import { MetaModule } from './meta/meta.module';
import { AuthModule } from './modules/auth/auth.module';
import { CommonServicesModule } from './modules/common-services/common-services.module';
import { AiModule } from './modules/ai/ai.module';
import { TenantSeedModule } from './modules/tenant-seed/tenant-seed.module';
import { BackgroundJobsWorkerModule } from './modules/background-jobs/background-jobs-worker.module';
import { MasterDataImportsModule } from './modules/master-data-imports/master-data-imports.module';
import { InformationSurveyModule } from './modules/information-survey/information-survey.module';
import { InformationSurveyWorkerModule } from './modules/information-survey/information-survey-worker.module';
import { PurchaseRequisitionLineRequirement } from './database/entities/purchase-requisition-line-requirement.entity';
import { QuotationLineRequirementResponse } from './database/entities/quotation-line-requirement-response.entity';
import { RfqLineRequirement } from './database/entities/rfq-line-requirement.entity';
import { RfqLineRequirementSource } from './database/entities/rfq-line-requirement-source.entity';
import { InformationTemplate } from './database/entities/information-template.entity';
import { InformationTemplateVersion } from './database/entities/information-template-version.entity';
import { InformationTemplateSection } from './database/entities/information-template-section.entity';
import { InformationFieldGuideAttachment } from './database/entities/information-field-guide-attachment.entity';
import { InformationTemplateField } from './database/entities/information-template-field.entity';
import { InformationRequest } from './database/entities/information-request.entity';
import { InformationRequestTarget } from './database/entities/information-request-target.entity';
import { InformationRequestItem } from './database/entities/information-request-item.entity';
import { InformationResponse } from './database/entities/information-response.entity';
import { InformationResponseVersion } from './database/entities/information-response-version.entity';
import { InformationResponseAnswer } from './database/entities/information-response-answer.entity';
import { InformationResponseAttachment } from './database/entities/information-response-attachment.entity';
import { InformationResponseReview } from './database/entities/information-response-review.entity';
import { InformationResponseComment } from './database/entities/information-response-comment.entity';
import { InformationRequestLink } from './database/entities/information-request-link.entity';
import { InformationActivityLog } from './database/entities/information-activity-log.entity';
import { InformationExportJob } from './database/entities/information-export-job.entity';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { UserPreferencesModule } from './modules/user-preferences/user-preferences.module';
import { CompanyProfileModule } from './modules/company-profile/company-profile.module';
import { OrganizationModule } from './modules/organization/organization.module';
import { EmployeesModule } from './modules/employees/employees.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { BuyerSuppliersModule } from './modules/buyer-suppliers/buyer-suppliers.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { JwtAuthGuard } from './modules/auth/jwt-auth.guard';
import { RolesGuard } from './modules/auth/roles.guard';
import { SupplierPortalGuard } from './modules/auth/supplier-portal.guard';
import { PasswordChangeGuard } from './modules/auth/password-change.guard';
import { SupplierPortalModule } from './modules/supplier-portal/supplier-portal.module';
import { ItemCategoriesModule } from './modules/item-categories/item-categories.module';
import { ItemsModule } from './modules/items/items.module';
import { UnitsOfMeasureModule } from './modules/units-of-measure/units-of-measure.module';
import { CurrenciesModule } from './modules/currencies/currencies.module';
import { DeliveryLocationsModule } from './modules/delivery-locations/delivery-locations.module';
import { ProcurementTermsModule } from './modules/procurement-terms/procurement-terms.module';
import { ProcurementConfigModule } from './modules/procurement-config/procurement-config.module';
import { FiscalModule } from './modules/fiscal/fiscal.module';
import { BudgetAccount } from './database/entities/budget-account.entity';
import { BudgetAccountPolicyRevision } from './database/entities/budget-account-policy-revision.entity';
import { CostCentersModule } from './modules/cost-centers/cost-centers.module';
import { BudgetAccountsModule } from './modules/budget-accounts/budget-accounts.module';
import { BudgetAllocationModule } from './modules/budget-allocation/budget-allocation.module';
import { BudgetAvailabilityModule } from './modules/budget-availability/budget-availability.module';
import { PurchaseRequisitionsModule } from './modules/purchase-requisitions/purchase-requisitions.module';
import { PurchaseOrdersModule } from './modules/purchase-orders/purchase-orders.module';
import { InvoiceMatchingModule } from './modules/invoice-matching/invoice-matching.module';
import { ProcurementDashboardModule } from './modules/procurement-dashboard/procurement-dashboard.module';
import { PaymentRequestsModule } from './modules/payment-requests/payment-requests.module';
import { SupplierInvoicesModule } from './modules/supplier-invoices/supplier-invoices.module';
import { PurchaseRequisition } from './database/entities/purchase-requisition.entity';
import { PurchaseRequisitionAttachment } from './database/entities/purchase-requisition-attachment.entity';
import { PurchaseRequisitionLine } from './database/entities/purchase-requisition-line.entity';
import { PrBudgetReservation } from './database/entities/pr-budget-reservation.entity';
import { PoBudgetCommitment } from './database/entities/po-budget-commitment.entity';
import { BudgetConsumption } from './database/entities/budget-consumption.entity';
import { BudgetRelease } from './database/entities/budget-release.entity';
import { PoBudgetCommitmentsModule } from './modules/po-budget-commitments/po-budget-commitments.module';
import { BudgetAdjustmentLedgerEntry } from './database/entities/budget-adjustment-ledger-entry.entity';
import { BudgetAdjustmentRequest } from './database/entities/budget-adjustment-request.entity';
import { BudgetLedgerEntry } from './database/entities/budget-ledger-entry.entity';
import { BudgetLedgerModule } from './modules/budget-ledger/budget-ledger.module';
import { BudgetReportsModule } from './modules/budget-reports/budget-reports.module';
import { ApprovalWorkflowDefinition } from './database/entities/approval-workflow-definition.entity';
import { ApprovalWorkflowStep } from './database/entities/approval-workflow-step.entity';
import { ApprovalWorkflowsModule } from './modules/approval-workflows/approval-workflows.module';
import { ApprovalInstance } from './database/entities/approval-instance.entity';
import { ApprovalInstanceEvent } from './database/entities/approval-instance-event.entity';
import { ApprovalInstanceTask } from './database/entities/approval-instance-task.entity';
import { ApprovalInstancesModule } from './modules/approval-instances/approval-instances.module';
import { SourcingEventsModule } from './modules/sourcing-events/sourcing-events.module';
import { SupplierQuotationsModule } from './modules/supplier-quotations/supplier-quotations.module';
import { PurchaseRequisitionLineDeliveryAllocation } from './database/entities/purchase-requisition-line-delivery-allocation.entity';
import { SupplierQuotation } from './database/entities/supplier-quotation.entity';
import { SupplierQuotationAttachment } from './database/entities/supplier-quotation-attachment.entity';
import { SupplierQuotationLine } from './database/entities/supplier-quotation-line.entity';
import { SupplierQuotationLineDeliveryFee } from './database/entities/supplier-quotation-line-delivery-fee.entity';
import { SupplierQuotationNegotiation } from './database/entities/supplier-quotation-negotiation.entity';
import { SupplierQuotationNegotiationDeliveryFee } from './database/entities/supplier-quotation-negotiation-delivery-fee.entity';
import { SupplierQuotationNegotiationResponse } from './database/entities/supplier-quotation-negotiation-response.entity';
import { SupplierQuotationNegotiationResponseDeliveryFee } from './database/entities/supplier-quotation-negotiation-response-delivery-fee.entity';
import { SupplierQuotationClarification } from './database/entities/supplier-quotation-clarification.entity';
import { SupplierQuotationVersion } from './database/entities/supplier-quotation-version.entity';
import { SupplierQuotationVersionLine } from './database/entities/supplier-quotation-version-line.entity';
import { SourcingEvent } from './database/entities/sourcing-event.entity';
import { SourcingEventLine } from './database/entities/sourcing-event-line.entity';
import { SourcingEventAttachment } from './database/entities/sourcing-event-attachment.entity';
import { SourcingEventSupplierInvitation } from './database/entities/sourcing-event-supplier-invitation.entity';
import { UserSourcingEventPin } from './database/entities/user-sourcing-event-pin.entity';
import { SourcingEvaluationCriterion } from './database/entities/sourcing-evaluation-criterion.entity';
import { SupplierQuotationEvaluationScore } from './database/entities/supplier-quotation-evaluation-score.entity';
import { SourcingEventAward } from './database/entities/sourcing-event-award.entity';
import { SourcingEventAwardLine } from './database/entities/sourcing-event-award-line.entity';
import { PurchaseOrder } from './database/entities/purchase-order.entity';
import { PurchaseOrderLine } from './database/entities/purchase-order-line.entity';
import { PurchaseOrderGeneration } from './database/entities/purchase-order-generation.entity';
import { PurchaseOrderDeliverySchedule } from './database/entities/purchase-order-delivery-schedule.entity';
import { PurchaseOrderIssuedVersion } from './database/entities/purchase-order-issued-version.entity';
import { PurchaseOrderIssuedVersionLine } from './database/entities/purchase-order-issued-version-line.entity';
import { GoodsReceiptLine } from './database/entities/goods-receipt-line.entity';
import { GoodsReceipt } from './database/entities/goods-receipt.entity';
import { GoodsReturnEvent } from './database/entities/goods-return-event.entity';
import { GoodsReturnLine } from './database/entities/goods-return-line.entity';
import { GoodsReturn } from './database/entities/goods-return.entity';
import { PoDeliveryShipmentLine } from './database/entities/po-delivery-shipment-line.entity';
import { PoDeliveryShipment } from './database/entities/po-delivery-shipment.entity';
import { InvoiceMatchRunLine } from './database/entities/invoice-match-run-line.entity';
import { InvoiceMatchRun } from './database/entities/invoice-match-run.entity';
import { SupplierInvoiceLine } from './database/entities/supplier-invoice-line.entity';
import { PaymentRequest } from './database/entities/payment-request.entity';
import { PoAmendmentEvent } from './database/entities/po-amendment-event.entity';
import { PoAmendmentRequestLine } from './database/entities/po-amendment-request-line.entity';
import { PoAmendmentRequest } from './database/entities/po-amendment-request.entity';
import { SupplierInvoice } from './database/entities/supplier-invoice.entity';
import { PurchaseOrderConfirmationEvent } from './database/entities/purchase-order-confirmation-event.entity';
import { requestIdMiddleware } from './common/middleware/request-id.middleware';
import { DemoTrialRequest } from './database/entities/demo-trial-request.entity';
import { PmsTrialModule } from './modules/pms-trial/pms-trial.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate: validateEnv,
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.get<string>('logLevel', { infer: true }) ?? 'info',
          customSuccessMessage: (request, response, responseTime) =>
            `${request.method} ${request.url} ${response.statusCode} ${responseTime}ms`,
          customErrorMessage: (request, response, responseTime) =>
            `${request.method} ${request.url} ${response.statusCode} ${responseTime}ms`,
          customSuccessObject: (_request, _response, logObject) => ({
            responseTime: logObject.responseTime,
          }),
          transport:
            config.get<string>('nodeEnv', { infer: true }) === 'development'
              ? { target: 'pino-pretty', options: { singleLine: true } }
              : undefined,
        },
      }),
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const nodeEnv = config.get<string>('nodeEnv', { infer: true });
        if (nodeEnv === 'test') {
          return {
            type: 'better-sqlite3' as const,
            database: ':memory:',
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
              SupplierQuotationEvaluationScore,
              SupplierQuotation,
              SupplierQuotationAttachment,
              SupplierQuotationLine,
              SupplierQuotationLineDeliveryFee,
              SupplierQuotationNegotiation,
              SupplierQuotationNegotiationDeliveryFee,
              SupplierQuotationNegotiationResponse,
              SupplierQuotationNegotiationResponseDeliveryFee,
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
            synchronize: true,
            dropSchema: true,
          };
        }

        const db = config.get<ReturnType<typeof configuration>['db']>('db', {
          infer: true,
        });
        if (!db) {
          throw new Error('Database configuration is missing');
        }
        const ssl = db.ssl ? { rejectUnauthorized: false } : false;
        return {
          ...(db.url
            ? { type: 'postgres' as const, url: db.url, ssl }
            : {
                type: 'postgres' as const,
                host: db.host,
                port: db.port,
                username: db.username,
                password: db.password,
                database: db.name,
                ssl,
              }),
          autoLoadEntities: true,
          entities: [AppBootstrap],
          migrations: [`${__dirname}/database/migrations/*.{ts,js}`],
          // Same table name as src/database/data-source.ts (CLI) so app-boot
          // migrations and CLI migrations share one migration history.
          migrationsTableName: 'typeorm_migrations',
          // Deployed containers (Cloud Run) set MIGRATIONS_RUN=true so a fresh
          // database is migrated on boot; local dev keeps manual migration:run.
          migrationsRun: process.env.MIGRATIONS_RUN === 'true',
          synchronize: false,
        };
      },
    }),
    AuthModule,
    CommonServicesModule,
    AiModule,
    NotificationsModule,
    UserPreferencesModule,
    TenantsModule,
    CompanyProfileModule,
    OrganizationModule,
    EmployeesModule,
    SuppliersModule,
    BuyerSuppliersModule,
    SupplierPortalModule,
    ItemCategoriesModule,
    ItemsModule,
    UnitsOfMeasureModule,
    CurrenciesModule,
    DeliveryLocationsModule,
    ProcurementTermsModule,
    ProcurementConfigModule,
    FiscalModule,
    CostCentersModule,
    BudgetAccountsModule,
    BudgetAllocationModule,
    BudgetAvailabilityModule,
    PurchaseRequisitionsModule,
    PurchaseOrdersModule,
    PoBudgetCommitmentsModule,
    BudgetLedgerModule,
    BudgetReportsModule,
    ApprovalWorkflowsModule,
    ApprovalInstancesModule,
    SourcingEventsModule,
    SupplierQuotationsModule,
    SupplierInvoicesModule,
    PaymentRequestsModule,
    InvoiceMatchingModule,
    ProcurementDashboardModule,
    HealthModule,
    StorageModule,
    MetaModule,
    TenantSeedModule,
    MasterDataImportsModule,
    InformationSurveyModule,
    PmsTrialModule,
    // Queue processors run only in the worker process (see worker-main.ts);
    // register each new queue's worker module here.
    ...(process.env.PMS_ROLE === 'worker'
      ? [BackgroundJobsWorkerModule, InformationSurveyWorkerModule]
      : []),
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PasswordChangeGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: SupplierPortalGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(requestIdMiddleware)
      .forRoutes({ path: '{*path}', method: RequestMethod.ALL });
  }
}
