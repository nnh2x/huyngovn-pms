import { Body, Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { CommitPoBudgetDto } from './dto/commit-po-budget.dto';
import { ConsumeBudgetDto } from './dto/consume-budget.dto';
import { ReleaseBudgetDto } from './dto/release-budget.dto';
import { PoBudgetCommitmentsService } from './po-budget-commitments.service';

@ApiTags('po-budget-commitments')
@ApiBearerAuth()
@Controller('purchase-requisitions')
export class PoBudgetCommitmentsController {
  constructor(private readonly service: PoBudgetCommitmentsService) {}

  @Post(':id/po-budget-commitments')
  @Roles('buyer', 'platform_admin')
  commit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommitPoBudgetDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.commit(id, dto, user);
  }

  @Post(':prId/po-budget-commitments/:id/consumptions')
  @Roles('buyer', 'platform_admin')
  consume(
    @Param('prId', ParseUUIDPipe) prId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConsumeBudgetDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.consume(prId, id, dto, user);
  }

  @Post(':prId/po-budget-commitments/:id/releases')
  @Roles('buyer', 'platform_admin')
  release(
    @Param('prId', ParseUUIDPipe) prId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReleaseBudgetDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.release(prId, id, dto, user);
  }
}
