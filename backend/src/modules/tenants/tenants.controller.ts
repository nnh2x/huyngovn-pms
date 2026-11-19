import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { TenantsService } from './tenants.service';

@ApiTags('tenants')
@ApiBearerAuth()
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenants: TenantsService) {}

  @Post()
  @Roles('platform_admin')
  @ApiOkResponse({ description: 'Create tenant' })
  create(
    @Body() dto: CreateTenantDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.tenants.create(dto, user.sub);
  }

  @Get()
  @Roles('platform_admin')
  list(@Query() query: PaginationQueryDto) {
    return this.tenants.listAll(query);
  }

  @Get('me')
  @Roles('buyer', 'supplier')
  getMine(@CurrentUser() user: RequestUser) {
    return this.tenants.getMine(user);
  }

  @Get(':id')
  @ApiOkResponse({ description: 'Tenant by id (scoped)' })
  getById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.tenants.getByIdForUser(id, user);
  }
}