import { ApiProperty } from '@nestjs/swagger';
import type { ContractType, HousingCost } from '../../common/housing-contract';
import { HousingCostDto } from '../../common/housing-cost.dto';

export class RankingScoresResponseDto {
  @ApiProperty({ example: 43, description: '교통 점수' })
  traffic: number;

  @ApiProperty({ example: 58, description: '생활편의 점수' })
  convenience: number;

  @ApiProperty({ example: 58, description: '안전 점수' })
  safety: number;

  @ApiProperty({ example: 82, description: '소음 점수' })
  noise: number;
}

export class RankingItemResponseDto {
  @ApiProperty({ example: 1, description: '순위' })
  rank: number;

  @ApiProperty({ example: '1174010700', description: '법정동 코드' })
  region_code: string;

  @ApiProperty({ example: '암사동', description: '법정동명' })
  region_name: string;

  @ApiProperty({ example: '강동구', nullable: true, description: '시군구명' })
  sigungu_name: string | null;

  @ApiProperty({ example: '11740', description: '시군구 코드' })
  sigungu_code: string;

  @ApiProperty({ example: 82, description: '랭킹 기준 점수' })
  score: number;

  @ApiProperty({ type: HousingCostDto, description: '선택한 계약 유형의 평균 거주비' })
  housing_cost: HousingCost;

  @ApiProperty({ example: 100, nullable: true, description: '기준 역까지 예상 소요시간(분)' })
  commute_minutes: number | null;

  @ApiProperty({ type: RankingScoresResponseDto, description: '카테고리별 점수' })
  scores: RankingScoresResponseDto;

  @ApiProperty({ example: ['2'], description: '검색 조건과 매칭된 지하철 호선 목록' })
  matched_subway_lines: string[];
}

export class RankingsResponseDto {
  @ApiProperty({ enum: ['jeonse', 'monthly'] })
  contract_type: ContractType;
  @ApiProperty({ example: 'overall', description: '랭킹 카테고리' })
  category: string;

  @ApiProperty({ example: '2호선', nullable: true, description: '랭킹 검색어' })
  keyword: string | null;

  @ApiProperty({ example: 1, description: '페이지 번호' })
  page: number;

  @ApiProperty({ example: 20, description: '조회 개수' })
  size: number;

  @ApiProperty({ example: 467, description: '전체 개수' })
  total_count: number;

  @ApiProperty({ type: [RankingItemResponseDto], description: '랭킹 목록' })
  rankings: RankingItemResponseDto[];
}
