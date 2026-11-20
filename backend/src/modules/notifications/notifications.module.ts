import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InAppNotification } from '../../database/entities/in-app-notification.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([InAppNotification, PurchaseOrder]),
    CommonServicesModule,
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
