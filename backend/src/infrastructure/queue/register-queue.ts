import { BullModule } from '@nestjs/bullmq';
import { redisConnection } from './redis-connection';
import type { QueueName } from './queue-names';

/** Registers a BullMQ queue on the shared Redis connection. */
export function registerQueue(name: QueueName) {
  return BullModule.registerQueue({ name, connection: redisConnection() });
}
