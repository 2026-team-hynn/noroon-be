import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Allow, IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CreateOnboardingDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  session_id: string;

  @ApiProperty({ enum: ['jeonse', 'monthly'], example: 'jeonse' })
  @Allow()
  contract_type: 'jeonse' | 'monthly';

  @ApiProperty({
    example: 3.5,
    nullable: true,
    description: 'null은 예산 제한 없음. 전세: 억원(소수 첫째 자리), 월세: 만원/월(정수)',
  })
  @Allow()
  housing_budget: number | null;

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
