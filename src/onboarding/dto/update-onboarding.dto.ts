import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class UpdateOnboardingDto {
  @ApiPropertyOptional({
    example: 7000,
    description: '보증금 예산(만원), 미설정은 null',
    nullable: true,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  deposit_budget?: number | null;

  @ApiPropertyOptional({
    example: 90,
    description: '월 주거비 예산(만원), 미설정은 null',
    nullable: true,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthly_budget?: number | null;

  @ApiPropertyOptional({
    example: 18,
    description: '예상 거주 기간(개월), 미설정은 null',
    nullable: true,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  residence_period_months?: number | null;

  @ApiPropertyOptional({
    example: 'station_0028',
    description: '기준 지하철역 ID, 미설정은 null',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  target_station_id?: string | null;

  @ApiPropertyOptional({
    example: '잠실역',
    description: '기준 지하철역 이름, 미설정은 null',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  target_station_name?: string | null;

  @ApiPropertyOptional({
    example: null,
    description: '희망 최대 이동 시간, 상관없음은 null',
    nullable: true,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  max_commute_minutes?: number | null;
}
