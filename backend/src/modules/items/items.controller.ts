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
import { CreateItemDto } from './dto/create-item.dto';
import { UpdateItemDto } from './dto/update-item.dto';
import { ItemsService } from './items.service';

@ApiTags('items')
@ApiBearerAuth()
@Controller('items')
export class ItemsController {
  constructor(private readonly items: ItemsService) {}

  @Post()
  @Roles('buyer', 'platform_admin')
  create(@Body() dto: CreateItemDto, @CurrentUser() user: RequestUser) {
    return this.items.create(dto, user);
  }

  @Get()
  @Roles('buyer', 'supplier', 'platform_admin')
  list(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto,
    @Query('search') search?: string,
  ) {
    return this.items.list(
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
    return this.items.getOne(id, user);
  }

  @Get(':id/snapshot')
  @Roles('buyer', 'platform_admin')
  snapshot(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.items.getSnapshot(id, user);
  }

  @Patch(':id')
  @Roles('buyer', 'platform_admin')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateItemDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.items.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('buyer', 'platform_admin')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.items.remove(id, user);
  }
}
