import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { BudgetLedgerService } from './budget-ledger.service';

@ApiTags('budget-ledger')
@ApiBearerAuth()
@Controller('budget-ledger')
@Roles('buyer', 'platform_admin')
export class BudgetLedgerController {
  constructor(private readonly service: BudgetLedgerService) {}

  @Get()
  list(
    @CurrentUser() user: RequestUser,
    @Query('budgetAccountId') budgetAccountId?: string,
  ) {
    return this.service.list(user, budgetAccountId);
  }

  @Get('accounts/:id')
  listAccount(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.list(user, id);
  }

  @Post('reconcile')
  reconcile(
    @CurrentUser() user: RequestUser,
    @Query('budgetAccountId') budgetAccountId?: string,
  ) {
    return this.service.reconcile(user, budgetAccountId);
  }
}
