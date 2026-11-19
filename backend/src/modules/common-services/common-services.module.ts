import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditEvent } from '../../database/entities/audit-event.entity';
import { NumberSequence } from '../../database/entities/number-sequence.entity';
import { OutboxMessage } from '../../database/entities/outbox-message.entity';
import { StoredDocument } from '../../database/entities/stored-document.entity';
import { AuditService } from './audit.service';
import { CommonServicesController } from './common-services.controller';
import { DocumentsService } from './documents.service';
import { OutboxService } from './outbox.service';
import { SequencesService } from './sequences.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AuditEvent,
      NumberSequence,
      OutboxMessage,
      StoredDocument,
    ]),
  ],
  controllers: [CommonServicesController],
  providers: [AuditService, SequencesService, OutboxService, DocumentsService],
  exports: [AuditService, SequencesService, OutboxService],
})
export class CommonServicesModule {}
