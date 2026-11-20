import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreatePaymentRequestDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;

  @ApiProperty({ example: '400.00' })
  @IsString()
  @IsNotEmpty()
  paymentAmount!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  paymentReference?: string;
}

export class PostPaymentRequestDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;
}
