import { Module } from '@nestjs/common';
import { MdmImportsModule } from './mdm-imports.module';
import { MdmImportProcessor } from './mdm-import.processor';

@Module({ imports: [MdmImportsModule], providers: [MdmImportProcessor] })
export class MdmImportsWorkerModule {}
