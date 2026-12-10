import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import {
  CreateCurrencyDto,
  SyncCurrenciesDto,
  UpdateCurrencyDto,
  UpsertCurrencyRateDto,
} from './dto/currency.dto';
import { CurrenciesService } from './currencies.service';

@ApiTags('currencies')
@ApiBearerAuth()
@Controller('currencies')
export class CurrenciesController {
  constructor(private readonly currencies: CurrenciesService) {}
  @Get() @Roles('buyer', 'platform_admin') list(
    @CurrentUser() user: RequestUser,
  ) {
    return this.currencies.list(user);
  }
  @Post() @Roles('buyer', 'platform_admin') create(
    @Body() dto: CreateCurrencyDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.currencies.create(dto, user);
  }
  @Post('sync') @Roles('buyer', 'platform_admin') sync(
    @Body() dto: SyncCurrenciesDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.currencies.sync(dto, user);
  }
  @Patch(':id') @Roles('buyer', 'platform_admin') update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCurrencyDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.currencies.update(id, dto, user);
  }
  @Get('exchange-rates') @Roles('buyer', 'platform_admin') listRates(
    @CurrentUser() user: RequestUser,
  ) {
    return this.currencies.listRates(user);
  }
  @Post('exchange-rates') @Roles('buyer', 'platform_admin') createRate(
    @Body() dto: UpsertCurrencyRateDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.currencies.createRate(dto, user);
  }
  @Patch('exchange-rates/:id') @Roles('buyer', 'platform_admin') updateRate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpsertCurrencyRateDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.currencies.updateRate(id, dto, user);
  }
}
