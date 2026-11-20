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
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { CreateSourcingEventDto } from './dto/create-sourcing-event.dto';
import { SourcingEventsService } from './sourcing-events.service';

@ApiTags('sourcing-events')
@ApiBearerAuth()
@Controller('sourcing-events')
export class SourcingEventsController {
  constructor(private readonly service: SourcingEventsService) {}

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
}
