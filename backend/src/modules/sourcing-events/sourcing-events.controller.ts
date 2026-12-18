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
import { CancelSourcingEventDto } from './dto/cancel-sourcing-event.dto';
import { ListSourcingEventsQueryDto } from './dto/list-sourcing-events-query.dto';
import {
  ApproveSourcingAwardDto,
  UpsertSourcingAwardDto,
  ValidateSourcingAwardDto,
} from './dto/upsert-sourcing-award.dto';
import { SetEvaluationCriteriaDto } from './dto/set-evaluation-criteria.dto';
import { UpsertQuotationScoresDto } from './dto/upsert-quotation-scores.dto';
import { CreatePurchaseOrdersFromAwardDto } from '../purchase-orders/dto/create-purchase-orders-from-award.dto';
import { PurchaseOrdersService } from '../purchase-orders/purchase-orders.service';
import { SourcingAwardService } from './sourcing-award.service';
import { SourcingAwardRecommendationService } from './sourcing-award-recommendation.service';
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
    private readonly award: SourcingAwardService,
    private readonly purchaseOrders: PurchaseOrdersService,
    private readonly recommendations: SourcingAwardRecommendationService,
  ) {}

  @Post()
  @Roles('buyer', 'platform_admin')
  create(
    @Body() dto: CreateSourcingEventDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.create(dto, user);
  }

  @Get()
  @Roles('buyer', 'platform_admin')
  list(
    @Query() query: ListSourcingEventsQueryDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.list(
      user,
      query.page ?? 1,
      query.limit ?? 20,
      query.search,
      query.eventType,
    );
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

  @Post(':id/pin')
  @Roles('buyer', 'platform_admin')
  togglePin(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.togglePin(id, user);
  }

  @Get(':id/cancellation-impact')
  @Roles('buyer', 'platform_admin')
  cancellationImpact(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.getCancellationImpact(id, user);
  }

  @Get(':id/cancellation-history')
  @Roles('buyer', 'platform_admin')
  cancellationHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.getCancellationHistory(id, user);
  }

  @Post(':id/cancel')
  @Roles('buyer', 'platform_admin')
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelSourcingEventDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.cancel(id, dto, user);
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

  @Get(':id/price-trend')
  @Roles('buyer', 'platform_admin')
  priceTrend(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('lineId', new ParseUUIDPipe({ optional: true }))
    lineId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.comparison.getPriceTrend(id, lineId, user);
  }

  @Get(':id/quotation-comparison')
  @Roles('buyer', 'platform_admin')
  quotationComparison(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.comparison.getComparison(id, user);
  }

  @Get(':id/award')
  @Roles('buyer', 'platform_admin')
  getAward(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.award.getAward(id, user);
  }

  @Put(':id/award')
  @Roles('buyer', 'platform_admin')
  upsertAward(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpsertSourcingAwardDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.award.upsertAward(id, dto, user);
  }

  @Post(':id/award/approve')
  @Roles('buyer', 'platform_admin')
  approveAward(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveSourcingAwardDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.award.approveAward(id, dto, user);
  }

  @Get(':id/award-recommendations')
  @Roles('buyer', 'platform_admin')
  awardRecommendations(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.recommendations.getRecommendations(id, user);
  }

  @Post(':id/award/validate')
  @Roles('buyer', 'platform_admin')
  validateAward(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ValidateSourcingAwardDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.award.validateAward(id, user, dto);
  }

  @Post(':id/close')
  @Roles('buyer', 'platform_admin')
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.closeEvent(id, user);
  }

  @Get(':id/award/po-input')
  @Roles('buyer', 'platform_admin')
  awardPoInput(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.award.getPoInput(id, user);
  }

  @Post(':id/purchase-orders')
  @Roles('buyer', 'platform_admin')
  createPurchaseOrdersFromAward(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreatePurchaseOrdersFromAwardDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.purchaseOrders.createFromAward(id, dto, user);
  }

  @Get(':id/purchase-order-generation-preview')
  @Roles('buyer', 'platform_admin')
  purchaseOrderGenerationPreview(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.purchaseOrders.generationPreview(id, user);
  }

  @Get(':id/purchase-orders')
  @Roles('buyer', 'platform_admin')
  listPurchaseOrdersForEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.purchaseOrders.listForEvent(id, user);
  }
}
