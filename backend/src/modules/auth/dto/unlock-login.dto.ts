import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class UnlockLoginDto {
  @ApiProperty({ example: 'buyer@tenant-a.test' })
  @IsEmail()
  email!: string;
}
