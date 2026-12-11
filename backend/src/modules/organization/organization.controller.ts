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
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { AssignEmployeeDto } from './dto/assign-employee.dto';
import { CreateOrgUnitDto } from './dto/create-org-unit.dto';
import { UpdateOrgUnitDto } from './dto/update-org-unit.dto';
import { OrganizationService } from './organization.service';

@ApiTags('organization')
@ApiBearerAuth()
@Controller('organization')
export class OrganizationController {
  constructor(private readonly org: OrganizationService) {}

  @Post('units')
  @Roles('platform_admin', 'buyer')
  createUnit(@Body() dto: CreateOrgUnitDto, @CurrentUser() user: RequestUser) {
    return this.org.createUnit(dto, user);
  }

  @Get('units')
  @Roles('platform_admin', 'buyer', 'supplier')
  listUnits(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto,
    @Query('tenantId') tenantId?: string,
    @Query('search') search?: string,
  ) {
    return this.org.listUnits(user, query, tenantId, search);
  }

  @Patch('units/:id')
  @Roles('platform_admin', 'buyer')
  updateUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrgUnitDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.org.updateUnit(id, dto, user);
  }

  @Delete('units/:id')
  @Roles('platform_admin', 'buyer')
  deleteUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.org.deleteUnit(id, user);
  }

  @Patch('units/:id/parent')
  @Roles('platform_admin', 'buyer')
  updateParent(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('parentId') parentId: string | null,
    @CurrentUser() user: RequestUser,
  ) {
    return this.org.updateParent(id, parentId ?? null, user);
  }

  @Get('memberships')
  @Roles('platform_admin', 'buyer')
  listMemberships(
    @CurrentUser() user: RequestUser,
    @Query('orgUnitId') orgUnitId?: string,
  ) {
    return this.org.listMemberships(user, orgUnitId);
  }

  @Delete('memberships/:id')
  @Roles('platform_admin', 'buyer')
  removeMembership(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.org.removeMembership(id, user);
  }

  @Post('memberships')
  @Roles('platform_admin', 'buyer')
  assign(@Body() dto: AssignEmployeeDto, @CurrentUser() user: RequestUser) {
    return this.org.assignEmployee(dto, user);
  }
}
