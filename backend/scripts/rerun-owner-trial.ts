import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { AppModule } from '../src/app.module';
import { DemoTrialRequest } from '../src/database/entities/demo-trial-request.entity';
import { DemoProvisioningService } from '../src/modules/pms-trial/demo/demo-provisioning.service';
import { PmsTrialService } from '../src/modules/pms-trial/pms-trial.service';

const email = process.argv[2];
if (!email) {
  console.error('Usage: rerun-owner-trial.ts <email>');
  process.exit(1);
}

async function main(): Promise<void> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  try {
    const result = await app.get(PmsTrialService).requestTrial(
      {
        email,
        project: 'PMS',
        source: 'portfolio',
        locale: 'vi',
        customerName: 'Nguyen Van A',
        companyName: 'Cong ty Demo FMCG',
        industries: ['FMCG'],
        companySize: 'medium',
        dataVolume: 'light',
        historicalYears: 3,
        currency: 'VND',
        country: 'VN',
        cfTurnstileToken: 'dev-token',
      },
      { ipAddress: '127.0.0.1', userAgent: 'rerun-owner-trial' },
    );
    console.log(JSON.stringify(result));
    const trials = app.get<Repository<DemoTrialRequest>>(
      getRepositoryToken(DemoTrialRequest),
    );
    const row = await trials.findOne({
      where: { ownerEmail: email, status: 'provisioning' },
      order: { createdAt: 'DESC' },
    });
    if (!row) throw new Error('Provisioning request was not created');
    await app.get(DemoProvisioningService).run(row.id);
    const done = await trials.findOne({ where: { id: row.id } });
    console.log(
      JSON.stringify({
        id: done?.id,
        status: done?.status,
        generationStatus: done?.generationStatus,
        error: done?.generationError,
        buyerTenantId: done?.buyerTenantId,
        adminLoginEmail: done?.adminLoginEmail,
      }),
    );
    if (done?.generationStatus !== 'READY') {
      throw new Error(done?.generationError ?? 'Provisioning did not finish');
    }
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack : error);
  process.exit(1);
});
