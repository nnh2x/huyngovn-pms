import { ApiProperty } from '@nestjs/swagger';
import { IsObject } from 'class-validator';

export class UpsertUserPreferenceDto {
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Preference value as a JSON object (e.g. table appearance).',
  })
  @IsObject()
  value!: Record<string, unknown>;
}
