import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Currency } from '../../database/entities/currency.entity';
import { CurrencyExchangeRate } from '../../database/entities/currency-exchange-rate.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { CurrenciesController } from './currencies.controller';
import { CurrenciesService } from './currencies.service';
import { CurrencyImportWriterService } from './currency-import-writer.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Currency, CurrencyExchangeRate]),
    CommonServicesModule,
  ],
  controllers: [CurrenciesController],
  providers: [CurrenciesService, CurrencyImportWriterService],
  exports: [CurrenciesService, CurrencyImportWriterService],
})
export class CurrenciesModule {}
