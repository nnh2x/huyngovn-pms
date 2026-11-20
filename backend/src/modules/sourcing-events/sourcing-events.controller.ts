import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { CreateSourcingEventDto } from './dto/create-sourcing-event.dto';
import { SetEvaluationCriteriaDto } from './dto/set-evaluation-criteria.dto';
import { UpsertQuotationScoresDto } from './dto/upsert-quotation-scores.dto';
import { SourcingEvaluationService } from './sourcing-evaluation.service';
import { SourcingQuotationComparisonService } from './sourcing-quotation-comparison.service';
import { SourcingEventsService } from './sourcing-events.service';

@ApiTags('sourcing-events')
@ApiBearerAuth()
@Controller('sourcing-events')
export class SourcingEventsController {
  constructor(
    private readonly service: SourcingEventsService,
    private readonly evaluation: SourcingEvaluationService,
    private readonly comparison: SourcingQuotationComparisonService,
  ) {}

  @Post()
  @Roles('buyer', 'platform_admin')
  create(
    @Body() dto: CreateSourcingEventDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.create(dto, user);
  }

  @Get('eligible-lines')
  @Roles('buyer', 'platform_admin')
  eligibleLines(
    @Query('purchaseRequisitionId', new ParseUUIDPipe({ optional: true }))
    purchaseRequisitionId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.listEligibleLines(user, purchaseRequisitionId);
  }

  @Get(':id')
  @Roles('buyer', 'platform_admin')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.get(id, user);
  }

  @Get(':id/evaluation-criteria')
  @Roles('buyer', 'platform_admin')
  getEvaluationCriteria(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.evaluation.listCriteria(id, user);
  }

  @Put(':id/evaluation-criteria')
  @Roles('buyer', 'platform_admin')
  setEvaluationCriteria(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetEvaluationCriteriaDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.evaluation.setCriteria(id, dto, user);
  }

  @Put(':id/quotations/:quotationId/evaluation-scores')
  @Roles('buyer', 'platform_admin')
  upsertQuotationScores(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('quotationId', ParseUUIDPipe) quotationId: string,
    @Body() dto: UpsertQuotationScoresDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.evaluation.upsertQuotationScores(id, quotationId, dto, user);
  }

  @Get(':id/evaluation-results')
  @Roles('buyer', 'platform_admin')
  evaluationResults(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.evaluation.listResults(id, user);
  }

  @Post(':id/open-quotations')
  @Roles('buyer', 'platform_admin')
  openQuotations(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.openQuotations(id, user);
  }

  @Get(':id/quotation-comparison')
  @Roles('buyer', 'platform_admin')
  quotationComparison(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.comparison.getComparison(id, user);
  }
}
