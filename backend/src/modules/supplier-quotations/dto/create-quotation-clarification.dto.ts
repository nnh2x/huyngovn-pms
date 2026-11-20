import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateQuotationClarificationDto {
  @ApiProperty({ example: 'Please confirm warranty term.' })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  message!: string;
}
