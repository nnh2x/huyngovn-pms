import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString, MaxLength, Min } from 'class-validator';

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
}
