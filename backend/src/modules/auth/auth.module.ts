import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { AppConfiguration } from '../../config/configuration';
import { RefreshSession } from '../../database/entities/refresh-session.entity';
import { User } from '../../database/entities/user.entity';
import { SupplierProfile } from '../../database/entities/supplier-profile.entity';
import { AiModule } from '../ai/ai.module';
import { CommonServicesModule } from '../common-services/common-services.module';
import { TenantsModule } from '../tenants/tenants.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';

@Module({
  imports: [
    // HTTP-layer anti-spam for the auth endpoints (per-IP, in-memory);
    // per-account lockout lives in AuthService on top of the audit log.
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 100 }],
    }),
    AiModule,
    CommonServicesModule,
    TenantsModule,
    TypeOrmModule.forFeature([User, RefreshSession, SupplierProfile]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfiguration, true>) => ({
        secret: config.get('auth.accessSecret', { infer: true }),
        signOptions: {
          expiresIn: config.get('auth.accessTtlSeconds', { infer: true }),
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
