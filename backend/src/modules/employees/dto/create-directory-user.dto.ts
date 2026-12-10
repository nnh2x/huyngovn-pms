import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length, Matches } from 'class-validator';

/** A brand-new login account created from the employee directory —
 * paired with an employee profile in the same admin action. The role
 * is fixed to `buyer` server-side; the account must change its initial
 * password on first login. */
export class CreateDirectoryUserDto {
  @ApiProperty({ example: 'nhanvien@company.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Str0ng-Passw0rd!' })
  @IsString()
  @Length(10, 128)
  @Matches(/[A-Za-z]/, { message: 'password must contain a letter' })
  @Matches(/[0-9]/, { message: 'password must contain a number' })
  password!: string;
}
