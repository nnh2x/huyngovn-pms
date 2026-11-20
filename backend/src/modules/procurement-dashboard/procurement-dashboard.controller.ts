import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { ProcurementDashboardQueryDto } from './dto/procurement-dashboard-query.dto';
import { ProcurementDashboardService } from './procurement-dashboard.service';

@ApiTags('procurement-dashboard')
@ApiBearerAuth()
@Controller('procurement-dashboard')
export class ProcurementDashboardController {
  constructor(private readonly dashboard: ProcurementDashboardService) {}

  @Get()
  @Roles('buyer', 'platform_admin')
  get(
    @Query() query: ProcurementDashboardQueryDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.dashboard.getSummary(user, query);
  }
}
