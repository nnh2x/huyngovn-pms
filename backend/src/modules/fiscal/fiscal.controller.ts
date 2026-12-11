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
import { CreateFiscalYearDto } from './dto/create-fiscal-year.dto';
import { UpdateFiscalYearDto } from './dto/update-fiscal-year.dto';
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
  listYears(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto,
    @Query('search') search?: string,
  ) {
    return this.fiscal.listYears(
      user,
      isPaginatedQuery(query) ? query : undefined,
      search,
    );
  }

  @Get('years/:id')
  @Roles('buyer', 'platform_admin')
  getYear(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.fiscal.getYear(id, user);
  }

  @Patch('years/:id')
  @Roles('buyer', 'platform_admin')
  updateYear(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFiscalYearDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.fiscal.updateYear(id, dto, user);
  }

  @Delete('years/:id')
  @Roles('buyer', 'platform_admin')
  deleteYear(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.fiscal.deleteYear(id, user);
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
