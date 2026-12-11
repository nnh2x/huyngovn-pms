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
import { DeliveryLocationsService } from './delivery-locations.service';
import { CreateDeliveryLocationDto } from './dto/create-delivery-location.dto';
import { UpdateDeliveryLocationDto } from './dto/update-delivery-location.dto';

@ApiTags('delivery-locations')
@ApiBearerAuth()
@Controller('delivery-locations')
export class DeliveryLocationsController {
  constructor(private readonly locations: DeliveryLocationsService) {}

  @Post()
  @Roles('buyer', 'platform_admin')
  create(
    @Body() dto: CreateDeliveryLocationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.locations.create(dto, user);
  }

  @Get()
  @Roles('buyer', 'supplier', 'platform_admin')
  list(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto,
    @Query('search') search?: string,
  ) {
    return this.locations.list(
      user,
      isPaginatedQuery(query) ? query : undefined,
      search,
    );
  }

  @Get('active')
  @Roles('buyer', 'supplier', 'platform_admin')
  listActive(@CurrentUser() user: RequestUser) {
    return this.locations.listActive(user);
  }

  @Get(':id')
  @Roles('buyer', 'supplier', 'platform_admin')
  getOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.locations.getOne(id, user);
  }

  @Patch(':id')
  @Roles('buyer', 'platform_admin')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDeliveryLocationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.locations.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('buyer', 'platform_admin')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.locations.remove(id, user);
  }
}
