import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ContractType, HousingCost } from '../../common/housing-contract';
import { HousingCostDto } from '../../common/housing-cost.dto';
import { TargetStationDto, TargetStationInfo } from '../../common/target-station.dto';

export class CreateComparisonResponseDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440002',
    description: '비교 결과 ID',
  })
  comparison_id: string;

  @ApiPropertyOptional({
    example: '2026-11-09T12:00:00.000Z',
    nullable: true,
    description: '결과 조회 및 공유 링크 만료 시각',
  })
  expires_at: string | null;
}

export class ComparisonScoresResponseDto {
  @ApiProperty({ example: 92, description: '교통 점수' })
  traffic: number;

  @ApiProperty({ example: 81, description: '생활편의 점수' })
  convenience: number;

  @ApiProperty({ example: 74, description: '안전 점수' })
  safety: number;

  @ApiProperty({ example: 65, description: '소음 점수' })
  noise: number;
}

export class ComparisonRentByHousingTypeResponseDto {
  @ApiProperty({ example: 'villa', description: '주거 유형' })
  housing_type: string;

  @ApiProperty({ example: 3.2, nullable: true, description: '선택한 계약 유형의 평균 거주비' })
  average_value: number | null;
}

export class ComparisonNearbyStationResponseDto {
  @ApiProperty({ example: 'station_004', description: '역 ID' })
  station_id: string;

  @ApiProperty({ example: '수유역', description: '역명' })
  station_name: string;

  @ApiProperty({ example: ['4'], description: '호선 목록' })
  lines: string[];
}

export class ComparisonRegionResponseDto {
  @ApiProperty({ example: '1130510100', description: '법정동 코드' })
  region_code: string;

  @ApiProperty({ example: '수유동', description: '법정동명' })
  region_name: string;

  @ApiProperty({ example: '강북구', nullable: true, description: '시군구명' })
  sigungu_name: string | null;

  @ApiProperty({ example: 82, description: '종합 점수' })
  score: number;

  @ApiProperty({ type: HousingCostDto, description: '선택한 계약 유형의 평균 거주비' })
  housing_cost: HousingCost;

  @ApiProperty({ example: 52, nullable: true, description: '기준 역까지 예상 소요시간(분)' })
  commute_minutes: number | null;

  @ApiProperty({ type: ComparisonScoresResponseDto, description: '카테고리별 점수' })
  scores: ComparisonScoresResponseDto;

  @ApiProperty({
    type: [ComparisonRentByHousingTypeResponseDto],
    description: '선택한 계약 유형의 주택 유형별 평균 거주비',
  })
  housing_cost_by_housing_type: ComparisonRentByHousingTypeResponseDto[];

  @ApiProperty({ type: [ComparisonNearbyStationResponseDto], description: '근처 지하철역 목록' })
  nearby_stations: ComparisonNearbyStationResponseDto[];
}

export class ComparisonCategoryTopRegionsResponseDto {
  @ApiProperty({ example: '수유동', nullable: true, description: '교통 점수 1위 지역명' })
  traffic: string | null;

  @ApiProperty({ example: '명동', nullable: true, description: '생활편의 점수 1위 지역명' })
  convenience: string | null;

  @ApiProperty({ example: '이태원동', nullable: true, description: '안전 점수 1위 지역명' })
  safety: string | null;

  @ApiProperty({ example: '이태원동', nullable: true, description: '소음 점수 1위 지역명' })
  noise: string | null;
}

export class ComparisonResultResponseDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440002',
    description: '비교 결과 ID',
  })
  comparison_id: string;

  @ApiProperty({ enum: ['jeonse', 'monthly'] })
  contract_type: ContractType;

  @ApiPropertyOptional({
    type: TargetStationDto,
    nullable: true,
    description: '비교 생성 당시 기준 지하철역',
  })
  target_station: TargetStationInfo | null;

  @ApiPropertyOptional({
    example: '2026-11-09T12:00:00.000Z',
    nullable: true,
    description: '결과 조회 및 공유 링크 만료 시각',
  })
  expires_at: string | null;

  @ApiProperty({ type: [ComparisonRegionResponseDto], description: '비교 지역 목록' })
  regions: ComparisonRegionResponseDto[];

  @ApiProperty({
    type: ComparisonCategoryTopRegionsResponseDto,
    description: '카테고리별 최고 점수 지역',
  })
  category_top_regions: ComparisonCategoryTopRegionsResponseDto;

  @ApiProperty({
    example:
      '수유동, 장위동, 석관동을 비교했어요. 교통 점수는 수유동이 가장 높고, 생활편의 점수는 장위동이 가장 높아요.',
    nullable: true,
    description: '초기 버전 BE 정형 비교 요약',
  })
  ai_summary: string | null;
}
