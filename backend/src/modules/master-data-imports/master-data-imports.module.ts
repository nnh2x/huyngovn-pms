import { Module } from '@nestjs/common';
import { BackgroundJobsModule } from '../background-jobs/background-jobs.module';
import { ItemsModule } from '../items/items.module';
import { ItemImportHandler } from './items/item-import.handler';
import { DeliveryLocationsModule } from '../delivery-locations/delivery-locations.module';
import { LocationImportHandler } from './locations/location-import.handler';
import { LocationImportService } from './locations/location-import.service';
import { UnitsOfMeasureModule } from '../units-of-measure/units-of-measure.module';
import { CurrenciesModule } from '../currencies/currencies.module';
import { CostCentersModule } from '../cost-centers/cost-centers.module';
import { UomImportService } from './uom/uom-import.service';
import { UomImportHandler } from './uom/uom-import.handler';
import { CurrencyImportService } from './currencies/currency-import.service';
import { CurrencyImportHandler } from './currencies/currency-import.handler';
import { CostCenterImportService } from './cost-centers/cost-center-import.service';
import { CostCenterImportHandler } from './cost-centers/cost-center-import.handler';
import { MasterDataImportsController } from './master-data-imports.controller';
import { ItemImportService } from './items/item-import.service';

/**
 * Master-data import API + orchestration. Generic queue/job logic comes
 * from BackgroundJobsModule; item DB writes come from ItemsModule.
 */
@Module({
  imports: [
    ItemsModule,
    DeliveryLocationsModule,
    UnitsOfMeasureModule,
    CurrenciesModule,
    CostCentersModule,
    BackgroundJobsModule,
  ],
  controllers: [MasterDataImportsController],
  providers: [
    ItemImportService,
    ItemImportHandler,
    LocationImportService,
    LocationImportHandler,
    UomImportService,
    UomImportHandler,
    CurrencyImportService,
    CurrencyImportHandler,
    CostCenterImportService,
    CostCenterImportHandler,
  ],
  exports: [ItemImportService],
})
export class MasterDataImportsModule {}
