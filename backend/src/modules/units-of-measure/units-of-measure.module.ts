import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UnitOfMeasure } from '../../database/entities/unit-of-measure.entity';
import { UomConversion } from '../../database/entities/uom-conversion.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { UnitsOfMeasureController } from './units-of-measure.controller';
import { UnitsOfMeasureService } from './units-of-measure.service';
import { UomImportWriterService } from './uom-import-writer.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([UnitOfMeasure, UomConversion]),
    CommonServicesModule,
  ],
  controllers: [UnitsOfMeasureController],
  providers: [UnitsOfMeasureService, UomImportWriterService],
  exports: [UnitsOfMeasureService, UomImportWriterService],
})
export class UnitsOfMeasureModule {}
