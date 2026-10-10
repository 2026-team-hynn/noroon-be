import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RecommendationPriorityCategory } from './create-recommendation.dto';
import type { ContractType, HousingCost } from '../../common/housing-contract';
import { HousingCostDto } from '../../common/housing-cost.dto';
import { TargetStationDto, TargetStationInfo } from '../../common/target-station.dto';

export class RecommendationCategoryScoresDto {
  @ApiProperty({ example: 77, description: '교통 점수' })
  traffic: number;

  @ApiProperty({ example: 71, description: '생활편의 점수' })
  convenience: number;

  @ApiProperty({ example: 88, description: '안전 점수' })
  safety: number;

  @ApiProperty({ example: 82, description: '소음 점수' })
  noise: number;
}

export class RecommendationItemResponseDto {
  @ApiProperty({ example: 1, description: '추천 순위' })
  rank: number;

  @ApiProperty({ example: '1174010700', description: '법정동 코드' })
  region_code: string;

  @ApiProperty({ example: '암사동', description: '법정동 이름' })
  region_name: string;

  @ApiPropertyOptional({
    example: '강동구',
    description: '시군구 이름',
    nullable: true,
  })
  sigungu_name: string | null;

  @ApiProperty({ example: 95, description: '사용자 우선순위 기반 매칭 점수' })
  matching_score: number;

  @ApiProperty({ type: HousingCostDto, description: '선택한 계약 유형의 평균 거주비' })
  housing_cost: HousingCost;

  @ApiPropertyOptional({
    example: 100,
    description: '온보딩 기준 역까지 예상 소요시간(분)',
    nullable: true,
  })
  commute_minutes: number | null;

  @ApiProperty({
    description: '카테고리별 점수',
    type: RecommendationCategoryScoresDto,
  })
  category_scores: RecommendationCategoryScoresDto;

  @ApiPropertyOptional({
    example: '생활 편의시설과 교통 접근성이 좋아요.',
    description: '추천 요약 문장',
    nullable: true,
  })
  summary: string | null;
}

export class CreateRecommendationResponseDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440001',
    description: '추천 요청 ID',
  })
  request_id: string;

  @ApiProperty({ enum: ['jeonse', 'monthly'] })
  contract_type: ContractType;

  @ApiPropertyOptional({
    type: TargetStationDto,
    nullable: true,
    description: '추천 생성 당시 기준 지하철역',
  })
  target_station: TargetStationInfo | null;

  @ApiPropertyOptional({
    example: '2026-11-09T12:00:00.000Z',
    description: '결과 조회 및 공유 링크 만료 시각',
    nullable: true,
  })
  expires_at: string | null;

  @ApiProperty({
    example: '파도가 잔잔한 해변을 찾는 바다거북',
    description: '추천 persona 유형 전체 문구',
  })
  persona_type: string;

  @ApiProperty({
    example: '파도가 잔잔한 해변을 찾는',
    description: '추천 persona 수식어',
  })
  persona_title: string;

  @ApiProperty({
    example: '바다거북',
    description: '추천 persona 이름',
  })
  persona_animal: string;

  @ApiProperty({
    example:
      '마음 놓고 머물 수 있는 평온함을 가장 중요하게 생각해요. 소란스럽지 않고 긴장을 내려놓을 수 있는 동네에서 편안함을 느껴요.',
    description: '추천 persona 설명',
  })
  persona_description: string;

  @ApiProperty({
    description: '매칭 점수 순 상위 5개 추천 지역 목록',
    type: [RecommendationItemResponseDto],
  })
  recommendations: RecommendationItemResponseDto[];
}

export class RecommendationResultResponseDto extends CreateRecommendationResponseDto {
  @ApiProperty({
    example: ['traffic', 'convenience', 'safety', 'noise'],
    description: '사용자가 정렬한 중요도 순서',
    enum: ['traffic', 'convenience', 'safety', 'noise'],
    isArray: true,
  })
  priority_categories: RecommendationPriorityCategory[];
}
