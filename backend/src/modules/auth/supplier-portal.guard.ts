import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SUPPLIER_PORTAL_ROLES_KEY } from '../../common/decorators/supplier-portal-roles.decorator';
import type { RequestUser } from './jwt.strategy';
import type { SupplierPortalRole } from './supplier-portal.types';

@Injectable()
export class SupplierPortalGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<SupplierPortalRole[]>(
      SUPPLIER_PORTAL_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required?.length) return true;

    const req = context.switchToHttp().getRequest<{ user?: RequestUser }>();
    const user = req.user;
    if (!user) throw new ForbiddenException();
    if (user.role === 'platform_admin') return true;
    if (user.role !== 'supplier') {
      throw new ForbiddenException('Supplier portal role required');
    }

    const portalRole = user.supplierPortalRole ?? 'admin';
    if (!required.includes(portalRole)) {
      throw new ForbiddenException('Insufficient supplier portal role');
    }
    return true;
  }
}
