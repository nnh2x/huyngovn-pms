import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeliveryLocation } from '../../database/entities/delivery-location.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { DeliveryLocationsController } from './delivery-locations.controller';
import { DeliveryLocationsService } from './delivery-locations.service';
import { LocationImportWriterService } from './location-import-writer.service';

@Module({
  imports: [TypeOrmModule.forFeature([DeliveryLocation]), CommonServicesModule],
  controllers: [DeliveryLocationsController],
  providers: [DeliveryLocationsService, LocationImportWriterService],
  exports: [DeliveryLocationsService, LocationImportWriterService],
})
export class DeliveryLocationsModule {}
