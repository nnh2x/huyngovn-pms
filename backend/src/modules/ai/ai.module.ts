import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ItemCategory } from '../../database/entities/item-category.entity';
import { ItemMaster } from '../../database/entities/item-master.entity';
import { UnitOfMeasure } from '../../database/entities/unit-of-measure.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { AiConversation } from '../../database/entities/ai-conversation.entity';
import { AiMessage } from '../../database/entities/ai-message.entity';
import { AiAgentRun } from '../../database/entities/ai-agent-run.entity';
import { AiToolExecution } from '../../database/entities/ai-tool-execution.entity';
import { SourcingEventsModule } from '../sourcing-events/sourcing-events.module';
import { SupplierQuotationsModule } from '../supplier-quotations/supplier-quotations.module';
import { BuyerSuppliersModule } from '../buyer-suppliers/buyer-suppliers.module';
import { PurchaseRequisitionsModule } from '../purchase-requisitions/purchase-requisitions.module';
import { BudgetAvailabilityModule } from '../budget-availability/budget-availability.module';
import { AgentOrchestratorService } from './agent/agent-orchestrator.service';
import { ConversationService } from './agent/conversation.service';
import { ProcurementAnalysisService } from './agent/procurement-analysis.service';
import { ProcurementAgentController } from './agent/procurement-agent.controller';
import { ProcurementToolsService } from './agent/procurement-tools.service';
import { ToolRegistryService } from './agent/tool-registry.service';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { FmcgAiController } from './fmcg/fmcg-ai.controller';
import { FmcgAiService } from './fmcg/fmcg-ai.service';
import { FmcgDatasetApplierService } from './fmcg/fmcg-dataset-applier.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ItemCategory,
      UnitOfMeasure,
      ItemMaster,
      AiConversation,
      AiMessage,
      AiAgentRun,
      AiToolExecution,
    ]),
    CommonServicesModule,
    SourcingEventsModule,
    SupplierQuotationsModule,
    BuyerSuppliersModule,
    PurchaseRequisitionsModule,
    BudgetAvailabilityModule,
  ],
  providers: [
    AiService,
    FmcgAiService,
    FmcgDatasetApplierService,
    ToolRegistryService,
    ProcurementAnalysisService,
    ProcurementToolsService,
    ConversationService,
    AgentOrchestratorService,
  ],
  controllers: [AiController, FmcgAiController, ProcurementAgentController],
  exports: [AiService, FmcgAiService, FmcgDatasetApplierService],
})
export class AiModule {}
