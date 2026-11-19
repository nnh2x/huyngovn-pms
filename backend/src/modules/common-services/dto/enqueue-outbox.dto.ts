import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class EnqueueOutboxDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(64)
  eventType!: string;

  @ApiProperty()
  @IsObject()
  payload!: Record<string, unknown>;
}

export class NextSequenceDto {
  @ApiPropertyOptional({ description: 'Required for platform_admin scope' })
  @IsOptional()
  @IsString()
  tenantId?: string;
}
