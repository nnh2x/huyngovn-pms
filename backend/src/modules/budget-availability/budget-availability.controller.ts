import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { BudgetAvailabilityService } from './budget-availability.service';
import { CheckBudgetAvailabilityDto } from './dto/check-budget-availability.dto';

@ApiTags('budget-availability')
@ApiBearerAuth()
@Controller('budget-availability')
export class BudgetAvailabilityController {
  constructor(private readonly availability: BudgetAvailabilityService) {}

  @Get('accounts/:id')
  @Roles('buyer', 'platform_admin')
  getAccount(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.availability.getForAccount(id, user);
  }

  @Post('check')
  @Roles('buyer', 'platform_admin')
  check(
    @Body() dto: CheckBudgetAvailabilityDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.availability.check(dto, user);
  }
}
