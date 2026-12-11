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
import { BudgetAccountsService } from './budget-accounts.service';
import { CreateBudgetAccountDto } from './dto/create-budget-account.dto';
import { ResolveBudgetPolicyDto } from './dto/resolve-budget-policy.dto';
import { UpdateBudgetAccountPolicyDto } from './dto/update-budget-account-policy.dto';
import { UpdateBudgetAccountDto } from './dto/update-budget-account.dto';

@ApiTags('budget-accounts')
@ApiBearerAuth()
@Controller('budget-accounts')
export class BudgetAccountsController {
  constructor(private readonly budgets: BudgetAccountsService) {}

  @Post()
  @Roles('buyer', 'platform_admin')
  create(
    @Body() dto: CreateBudgetAccountDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.budgets.create(dto, user);
  }

  @Post('resolve')
  @Roles('buyer', 'platform_admin')
  resolve(
    @Body() dto: ResolveBudgetPolicyDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.budgets.resolve(dto, user);
  }

  @Get()
  @Roles('buyer', 'platform_admin')
  list(
    @CurrentUser() user: RequestUser,
    @Query('fiscalPeriodId') fiscalPeriodId?: string,
    @Query() query?: PaginationQueryDto,
    @Query('search') search?: string,
  ) {
    return this.budgets.list(
      user,
      fiscalPeriodId,
      query && isPaginatedQuery(query) ? query : undefined,
      search,
    );
  }

  @Get(':id/revisions')
  @Roles('buyer', 'platform_admin')
  revisions(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.budgets.listRevisions(id, user);
  }

  @Patch(':id')
  @Roles('buyer', 'platform_admin')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBudgetAccountDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.budgets.updateAccount(id, dto, user);
  }

  @Delete(':id')
  @Roles('buyer', 'platform_admin')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.budgets.deleteAccount(id, user);
  }

  @Patch(':id/policy')
  @Roles('buyer', 'platform_admin')
  updatePolicy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBudgetAccountPolicyDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.budgets.updatePolicy(id, dto, user);
  }
}
