import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import { ApprovalInstanceEvent } from '../../database/entities/approval-instance-event.entity';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { CostCenterOrgUnit } from '../../database/entities/cost-center-org-unit.entity';
import { FiscalPeriod } from '../../database/entities/fiscal-period.entity';
import { ItemMaster } from '../../database/entities/item-master.entity';
import { OrgUnit } from '../../database/entities/org-unit.entity';
import { PrBudgetReservation } from '../../database/entities/pr-budget-reservation.entity';
import { PurchaseRequisitionAttachment } from '../../database/entities/purchase-requisition-attachment.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { PurchaseRequisitionLineDeliveryAllocation } from '../../database/entities/purchase-requisition-line-delivery-allocation.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import { StoredDocument } from '../../database/entities/stored-document.entity';
import { BudgetLedgerEntry } from '../../database/entities/budget-ledger-entry.entity';
import { Currency } from '../../database/entities/currency.entity';
import { CurrencyExchangeRate } from '../../database/entities/currency-exchange-rate.entity';
import { ProcurementConfig } from '../../database/entities/procurement-config.entity';
import { ApprovalInstancesModule } from '../approval-instances/approval-instances.module';
import { ApprovalWorkflowsModule } from '../approval-workflows/approval-workflows.module';
import { CommonServicesModule } from '../common-services/common-services.module';
import { PurchaseRequisitionsController } from './purchase-requisitions.controller';
import { PurchaseRequisitionsService } from './purchase-requisitions.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PurchaseRequisition,
      PurchaseRequisitionLine,
      PurchaseRequisitionLineDeliveryAllocation,
      PurchaseRequisitionAttachment,
      PrBudgetReservation,
      BudgetAccount,
      CostCenterOrgUnit,
      FiscalPeriod,
      BudgetLedgerEntry,
      ApprovalInstance,
      ApprovalInstanceEvent,
      OrgUnit,
      ItemMaster,
      StoredDocument,
      Currency,
      CurrencyExchangeRate,
      ProcurementConfig,
    ]),
    CommonServicesModule,
    ApprovalInstancesModule,
    ApprovalWorkflowsModule,
  ],
  controllers: [PurchaseRequisitionsController],
  providers: [PurchaseRequisitionsService],
  exports: [PurchaseRequisitionsService],
})
export class PurchaseRequisitionsModule {}
