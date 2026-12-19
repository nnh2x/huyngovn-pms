import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BuyerSupplierRelationship } from '../../database/entities/buyer-supplier-relationship.entity';
import { DemoTrialRequest } from '../../database/entities/demo-trial-request.entity';
import { SupplierProfile } from '../../database/entities/supplier-profile.entity';
import { Tenant } from '../../database/entities/tenant.entity';
import { User } from '../../database/entities/user.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { TenantsModule } from '../tenants/tenants.module';
import { AiModule } from '../ai/ai.module';
import { DemoBlueprintGenerator } from './demo/demo-blueprint.generator';
import { DemoDataApplierService } from './demo/demo-data-applier.service';
import { DemoProvisioningService } from './demo/demo-provisioning.service';
import { DemoTenantsController } from './demo-tenants.controller';
import { MailService } from './mail/mail.service';
import { PmsTrialController } from './pms-trial.controller';
import { PmsTrialService } from './pms-trial.service';
import { TurnstileService } from './turnstile.service';

@Module({
  imports: [
    // Same pattern as AuthModule: per-module throttler for public endpoints.
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 100 }],
    }),
    CommonServicesModule,
    TenantsModule,
    AiModule,
    TypeOrmModule.forFeature([
      DemoTrialRequest,
      User,
      Tenant,
      SupplierProfile,
      BuyerSupplierRelationship,
    ]),
  ],
  controllers: [PmsTrialController, DemoTenantsController],
  providers: [
    PmsTrialService,
    TurnstileService,
    MailService,
    DemoBlueprintGenerator,
    DemoDataApplierService,
    DemoProvisioningService,
  ],
})
export class PmsTrialModule {}
