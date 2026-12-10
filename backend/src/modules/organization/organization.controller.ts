import {
  Body,
  Controller,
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
  ) {
    return this.org.listUnits(user, query, tenantId);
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

  @Post('memberships')
  @Roles('platform_admin', 'buyer')
  assign(@Body() dto: AssignEmployeeDto, @CurrentUser() user: RequestUser) {
    return this.org.assignEmployee(dto, user);
  }
}
