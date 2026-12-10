import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class ApprovalWorkflowStepDto {
  @ApiProperty({
    example: 1,
    description: 'Sequential tier; same index = parallel',
  })
  @IsInt()
  @Min(1)
  stepIndex!: number;

  @ApiProperty({ example: 'buyer' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  approverRole!: string;

  @ApiProperty({
    required: false,
    description: 'Specific user assigned to approve this step.',
  })
  @IsOptional()
  @IsUUID()
  approverUserId?: string;
}
