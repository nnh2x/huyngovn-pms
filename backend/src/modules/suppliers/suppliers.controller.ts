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
import { SupplierPortalRoles } from '../../common/decorators/supplier-portal-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { RegisterSupplierDto } from './dto/register-supplier.dto';
import { SuppliersService } from './suppliers.service';

@ApiTags('suppliers')
@ApiBearerAuth()
@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Post('register')
  @Roles('supplier', 'platform_admin')
  @SupplierPortalRoles('admin', 'sales')
  register(@Body() dto: RegisterSupplierDto, @CurrentUser() user: RequestUser) {
    return this.suppliers.register(dto, user);
  }

  @Get('me')
  @Roles('supplier', 'buyer', 'platform_admin')
  getMine(@CurrentUser() user: RequestUser) {
    return this.suppliers.getMine(user);
  }

  @Post('me/submit')
  @Roles('supplier')
  @SupplierPortalRoles('admin', 'sales')
  submit(@CurrentUser() user: RequestUser) {
    return this.suppliers.submit(user);
  }

  @Post(':id/approve')
  @Roles('buyer', 'platform_admin')
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.suppliers.approve(id, user);
  }

  @Post(':id/reject')
  @Roles('buyer', 'platform_admin')
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('reason') reason: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.suppliers.reject(id, reason, user);
  }
}
