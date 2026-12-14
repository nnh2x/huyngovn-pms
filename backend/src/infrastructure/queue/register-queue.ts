import { BullModule } from '@nestjs/bullmq';
import { redisConnection } from './redis-connection';
import type { QueueName } from './queue-names';

/**
 * Registers a BullMQ queue. Connection is read here, so load-env must already
 * have populated REDIS_URL. Otherwise this falls back to 127.0.0.1:16379.
 */
export function registerQueue(name: QueueName) {
  return BullModule.registerQueue({ name, connection: redisConnection() });
}
