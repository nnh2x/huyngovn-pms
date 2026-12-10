import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class CreateConversationDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  module?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  entityType?: string;

  @IsOptional()
  @IsUUID()
  entityId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  /** platform_admin only: tenant to act on (validated server-side). */
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}

export class AgentContextDto {
  @IsOptional()
  @IsUUID()
  rfqId?: string;

  @IsOptional()
  @IsUUID()
  itemLineId?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  selectedQuotationIds?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(64)
  metric?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  view?: string;
}

export class SendAgentMessageDto {
  @IsString()
  @MaxLength(4000)
  content!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => AgentContextDto)
  context?: AgentContextDto;
}

export const AGENT_ROLES = ['buyer', 'platform_admin'] as const;
export type AgentRole = (typeof AGENT_ROLES)[number];
