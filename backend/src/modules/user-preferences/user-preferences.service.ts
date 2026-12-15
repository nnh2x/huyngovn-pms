import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserPreference } from '../../database/entities/user-preference.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import type { UpsertUserPreferenceDto } from './dto/upsert-user-preference.dto';

@Injectable()
export class UserPreferencesService {
  constructor(
    @InjectRepository(UserPreference)
    private readonly preferences: Repository<UserPreference>,
  ) {}

  private requireUserId(user: RequestUser): string {
    if (!user.sub) throw new ForbiddenException('User context required');
    return user.sub;
  }

  private toResponse(row: UserPreference) {
    return {
      id: row.id,
      key: row.key,
      value: row.value,
      version: row.version,
      updatedAt: row.updatedAt,
    };
  }

  async get(key: string, user: RequestUser) {
    const userId = this.requireUserId(user);
    const row = await this.preferences.findOne({
      where: { userId, key },
    });
    return row ? this.toResponse(row) : null;
  }

  async upsert(key: string, dto: UpsertUserPreferenceDto, user: RequestUser) {
    const userId = this.requireUserId(user);
    const existing = await this.preferences.findOne({
      where: { userId, key },
    });
    if (existing) {
      existing.value = dto.value;
      existing.tenantId = user.tenantId ?? existing.tenantId;
      existing.version += 1;
      return this.toResponse(await this.preferences.save(existing));
    }
    const saved = await this.preferences.save(
      this.preferences.create({
        tenantId: user.tenantId ?? null,
        userId,
        key,
        value: dto.value,
        version: 1,
      }),
    );
    return this.toResponse(saved);
  }

  async remove(key: string, user: RequestUser) {
    const userId = this.requireUserId(user);
    await this.preferences.delete({ userId, key });
    return { key, deleted: true };
  }
}
