import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import type { AppConfiguration } from '../../config/configuration';
import { RefreshSession } from '../../database/entities/refresh-session.entity';
import { User } from '../../database/entities/user.entity';
import type { AuthTokens, JwtPayload, UserRole } from './auth.types';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import { TenantsService } from '../tenants/tenants.service';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(RefreshSession)
    private readonly sessions: Repository<RefreshSession>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly tenants: TenantsService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthTokens> {
    this.assertTenantForRole(dto.role, dto.tenantId ?? null);
    if (dto.tenantId) {
      await this.tenants.requireActiveTenant(dto.tenantId);
    }
    const existing = await this.users.findOne({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const rounds = this.config.get('auth.bcryptRounds', { infer: true });
    const passwordHash = await bcrypt.hash(dto.password, rounds);
    const user = this.users.create({
      email: dto.email.toLowerCase(),
      passwordHash,
      role: dto.role,
      accountStatus: 'active',
      tenantId: dto.role === 'platform_admin' ? null : (dto.tenantId ?? null),
      supplierPortalRole: dto.role === 'supplier' ? 'admin' : null,
    });
    await this.users.save(user);
    if (user.tenantId) {
      await this.tenants.attachUserToTenant(user.id, user.tenantId);
    }
    return this.issueTokens(user);
  }

  async login(dto: LoginDto): Promise<AuthTokens> {
    const user = await this.users.findOne({
      where: { email: dto.email.toLowerCase() },
    });
    if (!user) throw new UnauthorizedException('Invalid credentials');
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');
    if (user.accountStatus === 'inactive') {
      throw new ForbiddenException('Account is inactive');
    }
    return this.issueTokens(user);
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    const hash = this.hashToken(refreshToken);
    const session = await this.sessions.findOne({
      where: {
        tokenHash: hash,
        revokedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
      relations: { user: true },
    });
    if (!session?.user) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (session.user.accountStatus === 'inactive') {
      throw new ForbiddenException('Account is inactive');
    }
    session.revokedAt = new Date();
    await this.sessions.save(session);
    return this.issueTokens(session.user);
  }

  async logout(refreshToken: string): Promise<void> {
    const hash = this.hashToken(refreshToken);
    const session = await this.sessions.findOne({
      where: { tokenHash: hash, revokedAt: IsNull() },
    });
    if (!session) return;
    session.revokedAt = new Date();
    await this.sessions.save(session);
  }

  buildPayload(user: User): JwtPayload {
    return {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      supplierPortalRole: user.supplierPortalRole,
    };
  }

  private async issueTokens(user: User): Promise<AuthTokens> {
    const accessTtl = this.config.get('auth.accessTtlSeconds', { infer: true });
    const refreshTtl = this.config.get('auth.refreshTtlSeconds', {
      infer: true,
    });
    const payload = this.buildPayload(user);

    const accessToken = await this.jwt.signAsync(payload, {
      expiresIn: accessTtl,
    });

    const refreshToken = randomBytes(48).toString('base64url');
    const expiresAt = new Date(Date.now() + refreshTtl * 1000);
    const session = this.sessions.create({
      userId: user.id,
      tokenHash: this.hashToken(refreshToken),
      expiresAt,
    });
    await this.sessions.save(session);

    return {
      accessToken,
      refreshToken,
      expiresIn: accessTtl,
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private assertTenantForRole(role: UserRole, tenantId: string | null): void {
    if (role === 'platform_admin' && tenantId) {
      throw new ForbiddenException('platform_admin cannot have tenantId');
    }
    if ((role === 'buyer' || role === 'supplier') && !tenantId) {
      throw new ForbiddenException(`${role} requires tenantId`);
    }
  }
}
