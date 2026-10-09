import { ApiPropertyOptional } from '@nestjs/swagger';
import { Allow, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class UpdateOnboardingDto {
  @ApiPropertyOptional({ enum: ['jeonse', 'monthly'] })
  @Allow()
  contract_type?: 'jeonse' | 'monthly';

  @ApiPropertyOptional({
    nullable: true,
    description: 'null은 예산 제한 없음. 전세: 억원(소수 첫째 자리), 월세: 만원/월(정수)',
  })
  @Allow()
  housing_budget?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  target_station_id?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  target_station_name?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  max_commute_minutes?: number | null;
}
