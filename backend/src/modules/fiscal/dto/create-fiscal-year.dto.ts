import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsString, Length } from 'class-validator';

export class CreateFiscalYearDto {
  @ApiProperty({ example: 'FY2025' })
  @IsString()
  @Length(1, 32)
  code!: string;

  @ApiProperty({ example: '2025-01-01' })
  @IsDateString()
  startsOn!: string;

  @ApiProperty({ example: '2025-12-31' })
  @IsDateString()
  endsOn!: string;
}
