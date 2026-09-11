import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CreateOnboardingDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비로그인 사용자 세션 ID',
  })
  @IsUUID()
  session_id: string;

  @ApiPropertyOptional({
    example: 5000,
    description: '보증금 예산(만원)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  deposit_budget?: number;

  @ApiPropertyOptional({
    example: 80,
    description: '월 주거비 예산(만원)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthly_budget?: number;

  @ApiPropertyOptional({
    example: 24,
    description: '예상 거주 기간(개월)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  residence_period_months?: number;

  @ApiPropertyOptional({
    example: 'station_0028',
    description: '기준 지하철역 ID',
  })
  @IsOptional()
  @IsString()
  target_station_id?: string;

  @ApiPropertyOptional({
    example: '잠실역',
    description: '기준 지하철역 이름',
  })
  @IsOptional()
  @IsString()
  target_station_name?: string;

  @ApiPropertyOptional({
    example: 30,
    description: '희망 최대 이동 시간, 상관없음은 null',
    nullable: true,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  max_commute_minutes?: number | null;
}
