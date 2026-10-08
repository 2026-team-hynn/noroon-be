import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ContractType, HousingCost } from './housing-contract';

export class HousingCostDto implements HousingCost {
  @ApiProperty({ enum: ['jeonse', 'monthly'] })
  contract_type: ContractType;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 3.42 })
  value: number | null;

  @ApiProperty({ enum: ['억원', '만원/월'] })
  unit: '억원' | '만원/월';
}
