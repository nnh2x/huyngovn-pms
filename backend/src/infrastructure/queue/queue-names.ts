// Central registry of BullMQ queue names. Add an entry here when a new
// background queue is introduced, then register it with registerQueue().
export const QUEUE_NAMES = {
  backgroundJobs: 'background-jobs',
  informationExports: 'information-exports',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
