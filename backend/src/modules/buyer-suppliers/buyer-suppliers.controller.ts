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
import {
  PaginationQueryDto,
  isPaginatedQuery,
} from '../../common/dto/pagination-query.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { SupplierPortalRoles } from '../../common/decorators/supplier-portal-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/jwt.strategy';
import { CreateDirectoryEntryDto } from './dto/create-directory-entry.dto';
import { UpdateDirectoryEntryDto } from './dto/update-directory-entry.dto';
import { BuyerSuppliersService } from './buyer-suppliers.service';
import { InviteSupplierDto } from './dto/invite-supplier.dto';
import { UpdateCategoriesDto } from './dto/update-categories.dto';
import { UpdateLinkStatusDto } from './dto/update-link-status.dto';

@ApiTags('buyer-suppliers')
@ApiBearerAuth()
@Controller('buyer-suppliers')
export class BuyerSuppliersController {
  constructor(private readonly buyerSuppliers: BuyerSuppliersService) {}

  @Post('directory')
  @Roles('buyer', 'platform_admin')
  createDirectoryEntry(
    @Body() dto: CreateDirectoryEntryDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.buyerSuppliers.createDirectoryEntry(dto, user);
  }

  @Get('directory')
  @Roles('buyer', 'platform_admin')
  listDirectory(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto,
  ) {
    return this.buyerSuppliers.listDirectory(
      user,
      isPaginatedQuery(query) ? query : undefined,
    );
  }

  @Get('merged')
  @Roles('buyer', 'platform_admin')
  listMerged(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto,
    @Query('search') search?: string,
  ) {
    return this.buyerSuppliers.listMerged(user, query, search);
  }

  @Get('merged/:id')
  @Roles('buyer', 'platform_admin')
  getMerged(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.buyerSuppliers.getMerged(user, id);
  }

  @Patch('directory/:id')
  @Roles('buyer', 'platform_admin')
  updateDirectoryEntry(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDirectoryEntryDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.buyerSuppliers.updateDirectoryEntry(id, dto, user);
  }

  @Delete('directory/:id')
  @Roles('buyer', 'platform_admin')
  deleteDirectoryEntry(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.buyerSuppliers.deleteDirectoryEntry(id, user);
  }

  @Post('directory/:id/approve')
  @Roles('buyer', 'platform_admin')
  approveDirectoryEntry(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.buyerSuppliers.approveDirectoryEntry(id, user);
  }

  @Post('directory/:id/initial-password')
  @Roles('buyer', 'platform_admin')
  reissueInitialPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.buyerSuppliers.reissueInitialPassword(id, user);
  }

  @Post('invite')
  @Roles('buyer', 'platform_admin')
  invite(@Body() dto: InviteSupplierDto, @CurrentUser() user: RequestUser) {
    return this.buyerSuppliers.invite(dto, user);
  }

  @Get('me/buyer')
  @Roles('buyer', 'platform_admin')
  listForBuyer(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto,
  ) {
    return this.buyerSuppliers.listForBuyer(
      user,
      isPaginatedQuery(query) ? query : undefined,
    );
  }

  @Get('me/supplier')
  @Roles('supplier', 'platform_admin')
  listForSupplier(@CurrentUser() user: RequestUser) {
    return this.buyerSuppliers.listForSupplier(user);
  }

  @Post(':id/accept')
  @Roles('supplier', 'platform_admin')
  @SupplierPortalRoles('admin', 'sales')
  accept(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.buyerSuppliers.accept(id, user);
  }

  @Patch(':id/status')
  @Roles('buyer', 'platform_admin')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLinkStatusDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.buyerSuppliers.updateStatus(id, dto.action, user);
  }

  @Patch(':id/categories')
  @Roles('buyer', 'platform_admin')
  updateCategories(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoriesDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.buyerSuppliers.updateCategories(id, dto.categories, user);
  }
}
