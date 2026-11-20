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
import { CommonServicesModule } from '../common-services/common-services.module';
import { SourcingEventInvitationsController } from './sourcing-event-invitations.controller';
import { SourcingEventInvitationsService } from './sourcing-event-invitations.service';
import { SourcingEventsController } from './sourcing-events.controller';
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
    ]),
    CommonServicesModule,
  ],
  controllers: [SourcingEventsController, SourcingEventInvitationsController],
  providers: [SourcingEventsService, SourcingEventInvitationsService],
})
export class SourcingEventsModule {}
