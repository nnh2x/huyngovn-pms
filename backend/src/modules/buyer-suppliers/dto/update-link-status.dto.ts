import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export class UpdateLinkStatusDto {
  @ApiProperty({ enum: ['suspend', 'activate', 'blacklist'] })
  @IsIn(['suspend', 'activate', 'blacklist'])
  action!: 'suspend' | 'activate' | 'blacklist';
}
