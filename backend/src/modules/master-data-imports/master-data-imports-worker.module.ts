import { Module } from '@nestjs/common';
import { MasterDataImportsModule } from './master-data-imports.module';
import { MasterDataImportProcessor } from './master-data-import.processor';

@Module({
  imports: [MasterDataImportsModule],
  providers: [MasterDataImportProcessor],
})
export class MasterDataImportsWorkerModule {}
