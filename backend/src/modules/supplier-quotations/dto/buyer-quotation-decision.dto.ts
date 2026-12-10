import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class BuyerQuotationDecisionDto {
  @ApiProperty({
    enum: ['accepted', 'rejected'],
    description:
      'Buyer deal decision on the submitted quotation: accept or reject the quoted price.',
  })
  @IsIn(['accepted', 'rejected'])
  decision!: 'accepted' | 'rejected';

  @ApiPropertyOptional({
    description:
      'Optional negotiation note sent to the supplier with the decision (e.g. asking for a lower price).',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
