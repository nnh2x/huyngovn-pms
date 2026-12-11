import { Logger } from '@nestjs/common';
import { QueueEvents } from 'bullmq';
import { redisConnection } from './redis-connection';
import type { QueueName } from './queue-names';

/** Logs BullMQ queue lifecycle events; returns the listener to close on shutdown. */
export function logQueueEvents(queueName: QueueName): QueueEvents {
  const logger = new Logger(`Queue:${queueName}`);
  const events = new QueueEvents(queueName, {
    connection: redisConnection(),
  });
  events.on('completed', ({ jobId }) => {
    logger.log(`Job ${jobId} completed`);
  });
  events.on('failed', ({ jobId, failedReason }) => {
    logger.error(`Job ${jobId} failed: ${failedReason}`);
  });
  events.on('stalled', ({ jobId }) => {
    logger.warn(`Job ${jobId} stalled`);
  });
  events.on('progress', ({ jobId, data }) => {
    logger.debug(`Job ${jobId} progress ${JSON.stringify(data)}`);
  });
  events.on('error', (error) => {
    logger.error(`Queue events error: ${error.message}`);
  });
  return events;
}
