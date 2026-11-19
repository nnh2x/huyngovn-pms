import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import type { BudgetAdjustmentStatus } from '../../database/entities/budget-adjustment-request.entity';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { BudgetAllocationService } from './budget-allocation.service';
import { AllocateBudgetAccountDto } from './dto/allocate-budget-account.dto';
import { CreateBudgetAdjustmentDto } from './dto/create-budget-adjustment.dto';
import { RejectBudgetAdjustmentDto } from './dto/reject-budget-adjustment.dto';

@ApiTags('budget-allocation')
@ApiBearerAuth()
@Controller()
export class BudgetAllocationController {
  constructor(private readonly allocation: BudgetAllocationService) {}

  @Post('budget-accounts/:id/allocate')
  @Roles('buyer', 'platform_admin')
  allocate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AllocateBudgetAccountDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.allocation.allocate(id, dto, user);
  }

  @Get('budget-accounts/:id/ledger')
  @Roles('buyer', 'platform_admin')
  ledger(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.allocation.listLedger(id, user);
  }

  @Post('budget-adjustments')
  @Roles('buyer', 'platform_admin')
  createAdjustment(
    @Body() dto: CreateBudgetAdjustmentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.allocation.createAdjustment(dto, user);
  }

  @Get('budget-adjustments')
  @Roles('buyer', 'platform_admin')
  listAdjustments(
    @CurrentUser() user: RequestUser,
    @Query('status') status?: BudgetAdjustmentStatus,
  ) {
    return this.allocation.listAdjustments(user, status);
  }

  @Post('budget-adjustments/:id/approve')
  @Roles('buyer', 'platform_admin')
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.allocation.approveAdjustment(id, user);
  }

  @Post('budget-adjustments/:id/reject')
  @Roles('buyer', 'platform_admin')
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectBudgetAdjustmentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.allocation.rejectAdjustment(id, user, dto.reason);
  }
}
