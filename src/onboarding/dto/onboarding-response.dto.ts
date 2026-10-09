import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class TargetStationResponseDto {
  @ApiProperty({
    example: 'station_0028',
    description: '기준 지하철역 ID',
  })
  station_id: string;

  @ApiProperty({
    example: '잠실역',
    description: '기준 지하철역 이름',
  })
  station_name: string;

  @ApiProperty({
    example: ['2', '8'],
    description: '지하철 호선 목록',
    type: [String],
  })
  lines: string[];
}

export class SaveOnboardingResponseDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비로그인 사용자 세션 ID',
  })
  session_id: string;

  @ApiProperty({
    example: '온보딩 정보가 저장되었습니다.',
    description: '저장 결과 메시지',
  })
  message: string;
}

export class UpdateOnboardingResponseDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비로그인 사용자 세션 ID',
  })
  session_id: string;

  @ApiProperty({
    example: '온보딩 정보가 수정되었습니다.',
    description: '수정 결과 메시지',
  })
  message: string;
}

export class OnboardingResponseDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비로그인 사용자 세션 ID',
  })
  session_id: string;

  @ApiProperty({ enum: ['jeonse', 'monthly'], example: 'jeonse' })
  contract_type: 'jeonse' | 'monthly';

  @ApiPropertyOptional({
    example: 3.5,
    description: '전세는 억원, 월세는 만원/월 기준 예산. null은 예산 제한 없음',
    nullable: true,
  })
  housing_budget: number | null;

  @ApiProperty({ enum: ['억원', '만원/월'], example: '억원' })
  housing_budget_unit: '억원' | '만원/월';

  @ApiPropertyOptional({
    description: '기준 지하철역 정보',
    type: TargetStationResponseDto,
    nullable: true,
  })
  target_station: TargetStationResponseDto | null;

  @ApiPropertyOptional({
    example: 30,
    description: '희망 최대 이동 시간, 상관없음은 null',
    nullable: true,
  })
  max_commute_minutes: number | null;

  @ApiProperty({
    example: '2026-05-01T12:00:00Z',
    description: '온보딩 정보 생성 시각',
  })
  created_at: string;

  @ApiProperty({
    example: '2026-05-01T12:10:00Z',
    description: '온보딩 정보 수정 시각',
  })
  updated_at: string;
}
