import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { DemoProvisioningService } from '../src/modules/pms-trial/demo/demo-provisioning.service';

const requestId = process.argv[2];
if (!requestId) {
  console.error('Usage: rerun-demo-trial.ts <request-id>');
  process.exit(1);
}

async function main(): Promise<void> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  try {
    await app.get(DemoProvisioningService).run(requestId);
    console.log(`Demo provisioning finished for ${requestId}`);
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack : error);
  process.exit(1);
});
