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
import { CreateFiscalYearDto } from './dto/create-fiscal-year.dto';
import { FiscalService } from './fiscal.service';

@ApiTags('fiscal')
@ApiBearerAuth()
@Controller('fiscal')
export class FiscalController {
  constructor(private readonly fiscal: FiscalService) {}

  @Post('years')
  @Roles('buyer', 'platform_admin')
  createYear(
    @Body() dto: CreateFiscalYearDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.fiscal.createYear(dto, user);
  }

  @Get('years')
  @Roles('buyer', 'platform_admin')
  listYears(@CurrentUser() user: RequestUser) {
    return this.fiscal.listYears(user);
  }

  @Get('years/:id')
  @Roles('buyer', 'platform_admin')
  getYear(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.fiscal.getYear(id, user);
  }

  @Post('periods/:id/close')
  @Roles('buyer', 'platform_admin')
  closePeriod(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.fiscal.closePeriod(id, user);
  }

  @Get('validate-date')
  @Roles('buyer', 'platform_admin')
  validateDate(@Query('date') date: string, @CurrentUser() user: RequestUser) {
    return this.fiscal.validateDate(date, user);
  }
}
