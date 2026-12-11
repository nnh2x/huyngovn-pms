import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  PaginationQueryDto,
  isPaginatedQuery,
} from '../../common/dto/pagination-query.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { CreateItemCategoryDto } from './dto/create-item-category.dto';
import { UpdateItemCategoryDto } from './dto/update-item-category.dto';
import { ItemCategoriesService } from './item-categories.service';

@ApiTags('item-categories')
@ApiBearerAuth()
@Controller('item-categories')
export class ItemCategoriesController {
  constructor(private readonly categories: ItemCategoriesService) {}

  @Post()
  @Roles('buyer', 'platform_admin')
  create(@Body() dto: CreateItemCategoryDto, @CurrentUser() user: RequestUser) {
    return this.categories.create(dto, user);
  }

  @Get()
  @Roles('buyer', 'supplier', 'platform_admin')
  list(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto,
    @Query('search') search?: string,
  ) {
    return this.categories.list(
      user,
      isPaginatedQuery(query) ? query : undefined,
      search,
    );
  }

  @Get(':id')
  @Roles('buyer', 'supplier', 'platform_admin')
  getOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.categories.getOne(id, user);
  }

  @Patch(':id')
  @Roles('buyer', 'platform_admin')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateItemCategoryDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.categories.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('buyer', 'platform_admin')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.categories.remove(id, user);
  }
}
