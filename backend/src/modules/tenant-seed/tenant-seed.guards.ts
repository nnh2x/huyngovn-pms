import { ForbiddenException } from '@nestjs/common';
import { SEED_ALLOWED_NODE_ENVS } from './tenant-seed.constants';

export function assertSeedEnvironmentAllowed(): void {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  if (
    !SEED_ALLOWED_NODE_ENVS.includes(
      nodeEnv as (typeof SEED_ALLOWED_NODE_ENVS)[number],
    )
  ) {
    throw new ForbiddenException(
      `Tenant seed is not allowed when NODE_ENV=${nodeEnv}. Allowed: ${SEED_ALLOWED_NODE_ENVS.join(', ')}`,
    );
  }
}
