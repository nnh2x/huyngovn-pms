import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OutboxMessage } from '../../database/entities/outbox-message.entity';

export type EnqueueOutboxInput = {
  idempotencyKey: string;
  eventType: string;
  payload: Record<string, unknown>;
};

@Injectable()
export class OutboxService {
  constructor(
    @InjectRepository(OutboxMessage)
    private readonly messages: Repository<OutboxMessage>,
  ) {}

  async enqueue(input: EnqueueOutboxInput): Promise<OutboxMessage> {
    const existing = await this.messages.findOne({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (existing) {
      return existing;
    }

    try {
      const row = this.messages.create({
        idempotencyKey: input.idempotencyKey,
        eventType: input.eventType,
        payload: input.payload,
        status: 'pending',
        attempts: 0,
      });
      return await this.messages.save(row);
    } catch {
      const again = await this.messages.findOne({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (again) return again;
      throw new Error('Failed to enqueue outbox message');
    }
  }

  async markSent(id: string): Promise<OutboxMessage> {
    const row = await this.require(id);
    row.status = 'sent';
    row.lastError = null;
    return this.messages.save(row);
  }

  async listPending(limit = 50): Promise<OutboxMessage[]> {
    return this.messages.find({
      where: { status: 'pending' },
      order: { createdAt: 'ASC' },
      take: limit,
    });
  }

  async markFailed(id: string, error: string): Promise<OutboxMessage> {
    const row = await this.require(id);
    row.status = 'failed';
    row.attempts += 1;
    row.lastError = error.slice(0, 2000);
    return this.messages.save(row);
  }

  async retry(id: string): Promise<OutboxMessage> {
    const row = await this.require(id);
    if (row.status === 'sent') {
      return row;
    }
    row.status = 'pending';
    row.attempts += 1;
    row.lastError = null;
    return this.messages.save(row);
  }

  private async require(id: string): Promise<OutboxMessage> {
    const row = await this.messages.findOne({ where: { id } });
    if (!row) {
      throw new NotFoundException('Outbox message not found');
    }
    return row;
  }
}
