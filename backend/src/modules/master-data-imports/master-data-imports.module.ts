import { Module } from '@nestjs/common';
import { BackgroundJobsModule } from '../background-jobs/background-jobs.module';
import { ItemsModule } from '../items/items.module';
import { ItemImportHandler } from './items/item-import.handler';
import { DeliveryLocationsModule } from '../delivery-locations/delivery-locations.module';
import { LocationImportHandler } from './locations/location-import.handler';
import { LocationImportService } from './locations/location-import.service';
import { MasterDataImportsController } from './master-data-imports.controller';
import { ItemImportService } from './items/item-import.service';

/**
 * Master-data import API + orchestration. Generic queue/job logic comes
 * from BackgroundJobsModule; item DB writes come from ItemsModule.
 */
@Module({
  imports: [ItemsModule, DeliveryLocationsModule, BackgroundJobsModule],
  controllers: [MasterDataImportsController],
  providers: [
    ItemImportService,
    ItemImportHandler,
    LocationImportService,
    LocationImportHandler,
  ],
  exports: [ItemImportService],
})
export class MasterDataImportsModule {}
