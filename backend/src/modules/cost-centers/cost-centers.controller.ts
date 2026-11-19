import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { CostCentersService } from './cost-centers.service';
import { CreateCostCenterDto } from './dto/create-cost-center.dto';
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
  list(@CurrentUser() user: RequestUser) {
    return this.centers.list(user);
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
}