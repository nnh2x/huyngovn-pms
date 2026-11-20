import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class SubmitSupplierQuotationDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;
}
