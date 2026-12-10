import {
  Body,
  Controller,
  Delete,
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
import { CreateUnitOfMeasureDto } from './dto/create-unit-of-measure.dto';
import { CreateUomConversionDto } from './dto/create-uom-conversion.dto';
import { UpdateUnitOfMeasureDto } from './dto/update-unit-of-measure.dto';
import { UnitsOfMeasureService } from './units-of-measure.service';

@ApiTags('units-of-measure')
@ApiBearerAuth()
@Controller('units-of-measure')
export class UnitsOfMeasureController {
  constructor(private readonly uom: UnitsOfMeasureService) {}

  @Post()
  @Roles('buyer', 'platform_admin')
  createUnit(
    @Body() dto: CreateUnitOfMeasureDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.uom.createUnit(dto, user);
  }

  @Get()
  @Roles('buyer', 'supplier', 'platform_admin')
  listUnits(@CurrentUser() user: RequestUser) {
    return this.uom.listUnits(user);
  }

  @Get('conversions')
  @Roles('buyer', 'supplier', 'platform_admin')
  listConversions(@CurrentUser() user: RequestUser) {
    return this.uom.listConversions(user);
  }

  @Post('conversions')
  @Roles('buyer', 'platform_admin')
  createConversion(
    @Body() dto: CreateUomConversionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.uom.createConversion(dto, user);
  }

  @Get(':id')
  @Roles('buyer', 'supplier', 'platform_admin')
  getUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.uom.getUnit(id, user);
  }

  @Patch(':id')
  @Roles('buyer', 'platform_admin')
  updateUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUnitOfMeasureDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.uom.updateUnit(id, dto, user);
  }

  @Delete('conversions/:id')
  @Roles('buyer', 'platform_admin')
  deleteConversion(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.uom.deleteConversion(id, user);
  }

  @Delete(':id')
  @Roles('buyer', 'platform_admin')
  deleteUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.uom.deleteUnit(id, user);
  }
}
