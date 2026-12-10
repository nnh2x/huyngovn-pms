import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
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
import { SupplierProfile } from '../../database/entities/supplier-profile.entity';
import { User } from '../../database/entities/user.entity';
import type { AuthTokens, JwtPayload, UserRole } from './auth.types';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import type { ChangePasswordDto } from './dto/change-password.dto';
import type { RequestUser } from './jwt.strategy';
import { TenantsService } from '../tenants/tenants.service';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(RefreshSession)
    private readonly sessions: Repository<RefreshSession>,
    @InjectRepository(SupplierProfile)
    private readonly supplierProfiles: Repository<SupplierProfile>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly tenants: TenantsService,
  ) { }

  async register(dto: RegisterDto): Promise<AuthTokens> {
    if (dto.role === 'platform_admin') {
      throw new ForbiddenException('Platform admins cannot self-register');
    }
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
    const supplierProfile =
      dto.role === 'supplier' && dto.tenantId
        ? await this.supplierProfiles.findOne({
          where: { tenantId: dto.tenantId },
        })
        : null;
    const user = this.users.create({
      email: dto.email.toLowerCase(),
      passwordHash,
      role: dto.role,
      accountStatus: 'active',
      tenantId: dto.tenantId ?? null,
      supplierProfileId: supplierProfile?.id ?? null,
      supplierPortalRole: dto.role === 'supplier' ? 'admin' : null,
    });
    await this.users.save(user);
    if (user.tenantId) {
      await this.tenants.attachUserToTenant(user.id, user.tenantId);
    }
    return this.issueTokens(user);
  }

  private async authenticate(dto: LoginDto) {
    const user = await this.users.findOne({
      where: { email: dto.email.toLowerCase() },
    });
    const dummyHash =
      '$2b$12$C6UzMDM.H6dfI/f/IKcEe.3ON3i6Kvu6R6JZ3Jc3WrxR8gGgP7OaK';
    const ok = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? dummyHash,
    );
    if (!user || !ok) throw new UnauthorizedException('Invalid credentials');
    if (user.accountStatus === 'inactive') {
      throw new ForbiddenException('Account is inactive');
    }
    return user;
  }

  private async authenticateForSupplier(dto: LoginDto) {
    const user = await this.users.findOne({
      where: { email: dto.email.toLowerCase(), role: 'supplier' },
    });
    const dummyHash =
      '$2b$12$C6UzMDM.H6dfI/f/IKcEe.3ON3i6Kvu6R6JZ3Jc3WrxR8gGgP7OaK';
    const ok = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? dummyHash,
    );
    if (!user || !ok) throw new UnauthorizedException('Invalid credentials');
    if (user.accountStatus === 'inactive') {
      throw new ForbiddenException('Account is inactive');
    }
    return user;
  }

  async login(dto: LoginDto): Promise<AuthTokens> {
    const user = await this.authenticate(dto);
    return this.issueTokens(user);
  }

  /** Supplier-portal login: same credentials, supplier accounts only. */
  async loginSupplier(dto: LoginDto): Promise<AuthTokens> {
    const user = await this.authenticateForSupplier(dto);
    if (user.role !== 'supplier') {
      throw new UnauthorizedException('Supplier account required');
    }
    return this.issueTokens(user);
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    const hash = this.hashToken(refreshToken);
    return this.sessions.manager.transaction(async (manager) => {
      const session = await manager.findOne(RefreshSession, {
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
      const spent = await manager.update(
        RefreshSession,
        { id: session.id, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );
      if (spent.affected !== 1) {
        throw new UnauthorizedException('Invalid refresh token');
      }
      return this.issueTokens(session.user, manager);
    });
  }

  async changePassword(
    dto: ChangePasswordDto,
    actor: RequestUser,
  ): Promise<AuthTokens> {
    const user = await this.users.findOne({ where: { id: actor.sub } });
    if (
      !user ||
      !(await bcrypt.compare(dto.currentPassword, user.passwordHash))
    ) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    const passwordHash = await bcrypt.hash(
      dto.newPassword,
      this.config.get('auth.bcryptRounds', { infer: true }),
    );
    return this.sessions.manager.transaction(async (manager) => {
      await manager.update(User, user.id, {
        passwordHash,
        mustChangePassword: false,
      });
      await manager.update(
        RefreshSession,
        { userId: user.id, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );
      const updated = await manager.findOneByOrFail(User, { id: user.id });
      return this.issueTokens(updated, manager);
    });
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

  async resetPasswordForTest(email: string, password: string): Promise<void> {
    if (this.config.get('nodeEnv', { infer: true }) !== 'test') {
      throw new ForbiddenException('Test-only password reset is disabled');
    }

    const user = await this.users.findOne({
      where: { email: email.toLowerCase() },
    });
    if (!user) throw new NotFoundException('User not found');

    const passwordHash = await bcrypt.hash(
      password,
      this.config.get('auth.bcryptRounds', { infer: true }),
    );
    await this.sessions.manager.transaction(async (manager) => {
      await manager.update(User, user.id, { passwordHash });
      await manager.update(
        RefreshSession,
        { userId: user.id, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );
    });
  }

  buildPayload(user: User): JwtPayload {
    return {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      supplierPortalRole: user.supplierPortalRole,
      mustChangePassword: user.mustChangePassword,
    };
  }

  async loadActiveUser(userId: string): Promise<User> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user || user.accountStatus !== 'active') {
      throw new UnauthorizedException();
    }
    return user;
  }

  private async issueTokens(
    user: User,
    manager = this.sessions.manager,
  ): Promise<AuthTokens> {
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
    const session = manager.create(RefreshSession, {
      userId: user.id,
      tokenHash: this.hashToken(refreshToken),
      expiresAt,
    });
    await manager.save(session);

    return {
      accessToken,
      refreshToken,
      expiresIn: accessTtl,
      mustChangePassword: user.mustChangePassword,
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
