import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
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
import { CostCentersService } from './cost-centers.service';
import { CreateCostCenterDto } from './dto/create-cost-center.dto';
import { SetCostCenterBudgetManagersDto } from './dto/set-cost-center-budget-managers.dto';
import { SetCostCenterOrgUnitsDto } from './dto/set-cost-center-org-units.dto';
import { UpdateCostCenterDto } from './dto/update-cost-center.dto';

@ApiTags('cost-centers')
@ApiBearerAuth()
@Controller('cost-centers')
export class CostCentersController {
  constructor(private readonly centers: CostCentersService) {}

  @Post()
  @Roles('buyer', 'platform_admin')
  create(@Body() dto: CreateCostCenterDto, @CurrentUser() user: RequestUser) {
    return this.centers.create(dto, user);
  }

  @Get()
  @Roles('buyer', 'platform_admin')
  list(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto,
    @Query('search') search?: string,
  ) {
    return this.centers.list(
      user,
      isPaginatedQuery(query) ? query : undefined,
      search,
    );
  }

  @Get(':id')
  @Roles('buyer', 'platform_admin')
  getById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.centers.getById(id, user);
  }

  @Patch(':id')
  @Roles('buyer', 'platform_admin')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCostCenterDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.centers.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('buyer', 'platform_admin')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.centers.remove(id, user);
  }

  @Put(':id/org-units')
  @Roles('buyer', 'platform_admin')
  setOrgUnits(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetCostCenterOrgUnitsDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.centers.setOrgUnits(id, dto.orgUnitIds, user);
  }

  @Put(':id/budget-managers')
  @Roles('buyer', 'platform_admin')
  setBudgetManagers(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetCostCenterBudgetManagersDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.centers.setBudgetManagers(id, dto.userIds, user);
  }
}
