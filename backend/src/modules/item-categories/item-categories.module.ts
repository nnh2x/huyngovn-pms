import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ItemCategory } from '../../database/entities/item-category.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { ItemCategoriesController } from './item-categories.controller';
import { ItemCategoriesService } from './item-categories.service';

@Module({
  imports: [TypeOrmModule.forFeature([ItemCategory]), CommonServicesModule],
  controllers: [ItemCategoriesController],
  providers: [ItemCategoriesService],
})
export class ItemCategoriesModule {}
