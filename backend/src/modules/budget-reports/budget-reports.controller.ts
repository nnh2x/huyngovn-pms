import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { BudgetReportsService } from './budget-reports.service';
import { BudgetReportQueryDto } from './dto/budget-report-query.dto';

@ApiTags('budget-reports')
@ApiBearerAuth()
@Controller('budget-reports')
export class BudgetReportsController {
  constructor(private readonly reports: BudgetReportsService) {}

  @Get('summary')
  @Roles('buyer', 'platform_admin')
  summary(
    @Query() query: BudgetReportQueryDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reports.summary(user, query);
  }

  @Get('ledger')
  @Roles('buyer', 'platform_admin')
  ledger(
    @Query() query: BudgetReportQueryDto & { budgetAccountId?: string },
    @CurrentUser() user: RequestUser,
  ) {
    return this.reports.ledgerDrilldown(user, query);
  }
}
