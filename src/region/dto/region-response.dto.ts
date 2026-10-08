import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ContractType, HousingCost } from '../../common/housing-contract';
import { HousingCostDto } from '../../common/housing-cost.dto';

export class RegionListItemResponseDto {
  @ApiProperty({
    example: '1130510100',
    description: '법정동 코드',
  })
  region_code: string;

  @ApiProperty({
    example: '수유동',
    description: '법정동 이름',
  })
  region_name: string;

  @ApiProperty({
    example: '11305',
    description: '시군구 코드',
  })
  sigungu_code: string;

  @ApiPropertyOptional({
    example: '강북구',
    description: '시군구 이름',
    nullable: true,
  })
  sigungu_name: string | null;

  @ApiPropertyOptional({
    example: '1171062000',
    description: '행정동 코드',
    nullable: true,
  })
  admin_code: string | null;

  @ApiPropertyOptional({
    example: '수유1동',
    description: '행정동 이름',
    nullable: true,
  })
  admin_name: string | null;

  @ApiPropertyOptional({
    example: 37.6389,
    description: '법정동 중심 위도',
    nullable: true,
  })
  center_lat: number | null;

  @ApiPropertyOptional({
    example: 127.0255,
    description: '법정동 중심 경도',
    nullable: true,
  })
  center_lng: number | null;
}

export class RegionsResponseDto {
  @ApiProperty({
    description: '지역 목록',
    type: [RegionListItemResponseDto],
  })
  regions: RegionListItemResponseDto[];
}

export class TrendingRegionItemResponseDto {
  @ApiProperty({ example: 1, description: '순위' })
  rank: number;

  @ApiProperty({ example: '1174010700', description: '법정동 코드' })
  region_code: string;

  @ApiProperty({ example: '명일동', description: '법정동 이름' })
  region_name: string;

  @ApiProperty({ example: '11740', description: '시군구 코드' })
  sigungu_code: string;

  @ApiPropertyOptional({
    example: '강동구',
    description: '시군구 이름',
    nullable: true,
  })
  sigungu_name: string | null;

  @ApiProperty({ example: 128, description: '집계 기간 내 클릭/진입 횟수' })
  search_count: number;

  @ApiPropertyOptional({
    example: 5.2,
    description: '현재 위치 기준 거리(km)',
    nullable: true,
  })
  distance_km: number | null;
}

export class TrendingRegionsResponseDto {
  @ApiProperty({ example: 'weekly', description: '집계 기간' })
  period: string;

  @ApiProperty({ example: 10, description: '조회 개수' })
  size: number;

  @ApiProperty({
    description: '요즘 뜨는 동네 목록',
    type: [TrendingRegionItemResponseDto],
  })
  regions: TrendingRegionItemResponseDto[];
}

export class SearchRegionItemResponseDto {
  @ApiProperty({
    example: '1130510100',
    description: '법정동 코드',
  })
  region_code: string;

  @ApiProperty({
    example: '수유동',
    description: '법정동 이름',
  })
  region_name: string;

  @ApiPropertyOptional({
    example: '강북구',
    description: '시군구 이름',
    nullable: true,
  })
  sigungu_name: string | null;

  @ApiPropertyOptional({
    example: '교통 접근성이 우수한 지역',
    description: '지역 요약',
    nullable: true,
  })
  short_summary: string | null;

  @ApiPropertyOptional({
    example: 37.6389,
    description: '법정동 중심 위도',
    nullable: true,
  })
  center_lat: number | null;

  @ApiPropertyOptional({
    example: 127.0255,
    description: '법정동 중심 경도',
    nullable: true,
  })
  center_lng: number | null;

  @ApiProperty({ type: HousingCostDto, description: '선택한 계약 유형의 평균 거주비' })
  housing_cost: HousingCost;

  @ApiPropertyOptional({
    example: 2.4,
    description: '현재 위치 기준 거리(km)',
    nullable: true,
  })
  distance_km: number | null;

  @ApiPropertyOptional({
    example: 1.1,
    description: '온보딩 기준 역까지 거리(km)',
    nullable: true,
  })
  target_station_distance_km: number | null;

  @ApiProperty({
    description: '검색어와 매칭된 지하철역 목록',
    type: 'array',
    items: {
      type: 'object',
      properties: {
        station_id: { type: 'string', example: 'station_222' },
        station_name: { type: 'string', example: '역삼역' },
        lines: {
          type: 'array',
          items: { type: 'string' },
          example: ['2'],
        },
      },
    },
  })
  matched_stations: MatchedStationResponseDto[];
}

export class MatchedStationResponseDto {
  @ApiProperty({
    example: 'station_222',
    description: '지하철역 ID',
  })
  station_id: string;

  @ApiProperty({
    example: '역삼역',
    description: '지하철역 이름',
  })
  station_name: string;

  @ApiProperty({
    example: ['2'],
    description: '호선 목록',
    type: [String],
  })
  lines: string[];
}

export class SearchRegionsResponseDto {
  @ApiProperty({
    example: '수유',
    description: '검색어',
  })
  keyword: string;

  @ApiProperty({ enum: ['jeonse', 'monthly'] })
  contract_type: ContractType;

  @ApiProperty({
    example: 2,
    description: '전체 검색 결과 수',
  })
  total_count: number;

  @ApiProperty({
    example: 'distance',
    description: '적용된 정렬 기준',
  })
  sort: string;

  @ApiProperty({
    description: '지역 검색 결과',
    type: [SearchRegionItemResponseDto],
  })
  regions: SearchRegionItemResponseDto[];

  @ApiProperty({
    example: 1,
    description: '페이지 번호',
  })
  page: number;

  @ApiProperty({
    example: 20,
    description: '조회 개수',
  })
  size: number;
}

export class RecentRegionSearchItemResponseDto {
  @ApiProperty({
    example: '2호선',
    description: '최근 검색어',
  })
  keyword: string;

  @ApiProperty({
    example: '2026-07-25T12:00:00Z',
    description: '검색 시각',
  })
  searched_at: string;
}

export class RecentRegionSearchesResponseDto {
  @ApiProperty({
    description: '최근 지역 검색어 목록',
    type: [RecentRegionSearchItemResponseDto],
  })
  recent_keywords: RecentRegionSearchItemResponseDto[];
}

export class RegionSearchMessageResponseDto {
  @ApiProperty({
    example: '최근 검색어가 저장되었습니다.',
    description: '처리 메시지',
  })
  message: string;
}

export class RegionSearchClickMessageResponseDto {
  @ApiProperty({
    example: '지역 검색 클릭 로그가 저장되었습니다.',
    description: '처리 메시지',
  })
  message: string;
}

export class RegionDetailSummaryResponseDto {
  @ApiPropertyOptional({
    example: '교통이 편리하고 주거비 부담이 적은 지역',
    description: '짧은 지역 요약',
    nullable: true,
  })
  short_summary: string | null;

  @ApiPropertyOptional({
    example: '4호선 접근성이 우수하며 사회초년생 선호도가 높습니다.',
    description: '상세 지역 요약',
    nullable: true,
  })
  summary_text: string | null;
}

export class RegionDetailScoresResponseDto {
  @ApiProperty({ example: 92, description: '소음 점수' })
  noise: number;

  @ApiProperty({ example: 92, description: '안전 점수' })
  safety: number;

  @ApiProperty({ example: 92, description: '생활 편의 점수' })
  convenience: number;

  @ApiProperty({ example: 54, description: '교통 점수' })
  traffic: number;

  @ApiProperty({ example: 82, description: '종합 점수' })
  base_score: number;
}

export class RegionDetailCategoryScoresResponseDto {
  @ApiProperty({ example: 54, description: '교통 점수' })
  traffic: number;

  @ApiProperty({ example: 92, description: '생활 편의 점수' })
  convenience: number;

  @ApiProperty({ example: 92, description: '안전 점수' })
  safety: number;

  @ApiProperty({ example: 92, description: '소음 점수' })
  noise: number;
}

export class RegionDetailRankPercentileResponseDto {
  @ApiProperty({
    example: 'top',
    description: '상위/하위 방향',
    enum: ['top', 'bottom'],
  })
  percentile_label: 'top' | 'bottom';

  @ApiProperty({ example: 28, description: '상위/하위 퍼센트' })
  display_percent: number;

  @ApiProperty({ example: 28.14 })
  top_percent: number;
}

export class RegionDetailCommuteResponseDto {
  @ApiPropertyOptional({
    example: 'station_222',
    description: '온보딩 기준 역 ID',
    nullable: true,
  })
  target_station_id: string | null;

  @ApiPropertyOptional({
    example: '강남역',
    description: '온보딩 기준 역 이름',
    nullable: true,
  })
  target_station_name: string | null;

  @ApiPropertyOptional({
    example: 35,
    description: '기준 역까지 예상 소요시간(분)',
    nullable: true,
  })
  minutes: number | null;
}

export class RegionDetailRentByHousingTypeResponseDto {
  @ApiProperty({
    example: 'villa',
    description: '주거 유형',
    enum: ['villa', 'officetel', 'apartment'],
  })
  housing_type: 'villa' | 'officetel' | 'apartment';

  @ApiPropertyOptional({
    example: 41,
    description: '해당 지역의 계약 유형별 평균 거주비',
    nullable: true,
  })
  average_value: number | null;

  @ApiPropertyOptional({
    example: 48,
    description: '서울시의 계약 유형별 평균 거주비',
    nullable: true,
  })
  seoul_average_value: number | null;
}

export class RegionDetailStationResponseDto {
  @ApiProperty({ example: 'station_222', description: '지하철역 ID' })
  station_id: string;

  @ApiProperty({ example: '역삼역', description: '지하철역 이름' })
  station_name: string;

  @ApiProperty({
    example: ['2'],
    description: '호선 목록',
    type: [String],
  })
  lines: string[];

  @ApiPropertyOptional({
    example: 0.8,
    description: '법정동 중심 기준 거리(km)',
    nullable: true,
  })
  distance_km: number | null;
}

export class RegionDetailSimilarRegionResponseDto {
  @ApiProperty({ example: '1111010700', description: '유사 지역 코드' })
  region_code: string;

  @ApiProperty({ example: '체부동', description: '유사 지역 이름' })
  region_name: string;

  @ApiPropertyOptional({
    example: '종로구',
    description: '시군구 이름',
    nullable: true,
  })
  sigungu_name: string | null;

  @ApiPropertyOptional({ example: 80, description: '종합 점수', nullable: true })
  score: number | null;

  @ApiProperty({ type: HousingCostDto, description: '선택한 계약 유형의 평균 거주비' })
  housing_cost: HousingCost;

  @ApiPropertyOptional({
    example: 40,
    description: '기준 역까지 예상 소요시간(분)',
    nullable: true,
  })
  commute_minutes: number | null;

  @ApiProperty({
    description: '유사 지역 카테고리별 점수',
    type: RegionDetailCategoryScoresResponseDto,
  })
  scores: RegionDetailCategoryScoresResponseDto;
}

export class RegionDetailSimilarGroupsResponseDto {
  @ApiProperty({
    description: '점수 기준 유사 지역',
    type: [RegionDetailSimilarRegionResponseDto],
  })
  score: RegionDetailSimilarRegionResponseDto[];

  @ApiProperty({
    description: '선택한 계약 유형의 거주비 기준 유사 지역',
    type: [RegionDetailSimilarRegionResponseDto],
  })
  housing_cost: RegionDetailSimilarRegionResponseDto[];

  @ApiProperty({
    description: '교통 기준 유사 지역',
    type: [RegionDetailSimilarRegionResponseDto],
  })
  traffic: RegionDetailSimilarRegionResponseDto[];
}

export class RegionDetailResponseDto {
  @ApiProperty({ example: '1111010600', description: '법정동 코드' })
  region_code: string;

  @ApiProperty({ example: '통의동', description: '법정동 이름' })
  region_name: string;

  @ApiPropertyOptional({ example: '11', description: '시도 코드', nullable: true })
  sido_code: string | null;

  @ApiPropertyOptional({
    example: '서울특별시',
    description: '시도 이름',
    nullable: true,
  })
  sido_name: string | null;

  @ApiProperty({ example: '11110', description: '시군구 코드' })
  sigungu_code: string;

  @ApiPropertyOptional({
    example: '종로구',
    description: '시군구 이름',
    nullable: true,
  })
  sigungu_name: string | null;

  @ApiPropertyOptional({
    example: 37.5788,
    description: '법정동 중심 위도',
    nullable: true,
  })
  center_lat: number | null;

  @ApiPropertyOptional({
    example: 126.9735,
    description: '법정동 중심 경도',
    nullable: true,
  })
  center_lng: number | null;

  @ApiPropertyOptional({
    example: '2026.06',
    description: 'Feature 데이터 버전',
    nullable: true,
  })
  data_version: string | null;

  @ApiProperty({ example: 82, description: '지역 종합 점수' })
  score: number;

  @ApiPropertyOptional({
    description: '종합 점수 상위/하위 퍼센트',
    type: RegionDetailRankPercentileResponseDto,
    nullable: true,
  })
  rank_percentile: RegionDetailRankPercentileResponseDto | null;

  @ApiProperty({ type: HousingCostDto, description: '선택한 계약 유형의 평균 거주비' })
  housing_cost: HousingCost;

  @ApiProperty({
    description: '온보딩 기준 역까지 예상 소요시간',
    type: RegionDetailCommuteResponseDto,
  })
  commute: RegionDetailCommuteResponseDto;

  @ApiProperty({ description: '지역 요약', type: RegionDetailSummaryResponseDto })
  summary: RegionDetailSummaryResponseDto;

  @ApiProperty({ description: '카테고리 점수', type: RegionDetailScoresResponseDto })
  scores: RegionDetailScoresResponseDto;

  @ApiProperty({
    example: ['traffic', 'housing'],
    description: '상위 feature 목록',
    type: [String],
  })
  top_features: string[];

  @ApiProperty({
    description: '선택한 계약 유형의 주택 유형별 평균 거주비',
    type: [RegionDetailRentByHousingTypeResponseDto],
  })
  housing_cost_by_housing_type: RegionDetailRentByHousingTypeResponseDto[];

  @ApiProperty({
    description: '근처 지하철역 목록',
    type: [RegionDetailStationResponseDto],
  })
  nearby_stations: RegionDetailStationResponseDto[];

  @ApiProperty({
    description: '기준별 유사 지역 목록',
    type: RegionDetailSimilarGroupsResponseDto,
  })
  similar_regions: RegionDetailSimilarGroupsResponseDto;
}

export class RegionAnalysisPercentileResponseDto {
  @ApiProperty({
    example: 'top',
    description: '상위/하위 방향',
    enum: ['top', 'bottom'],
  })
  percentile_label: 'top' | 'bottom';

  @ApiProperty({ example: 26, description: '상위/하위 퍼센트' })
  display_percent: number;

  @ApiProperty({ example: 2.57 })
  top_percent: number;
}

export class RegionAnalysisComparisonResponseDto {
  @ApiPropertyOptional({
    example: 70,
    description: '해당 법정동 점수',
    nullable: true,
  })
  region_average: number | null;

  @ApiPropertyOptional({
    example: 62,
    description: '해당 시군구 평균 점수',
    nullable: true,
  })
  sigungu_average: number | null;

  @ApiPropertyOptional({
    example: 81,
    description: '서울시 평균 점수',
    nullable: true,
  })
  sido_average: number | null;
}

export class RegionAnalysisMetricResponseDto {
  @ApiProperty({ example: '소음 민원 건수', description: '지표명' })
  display_name: string;

  @ApiProperty({ example: 'subway_accessibility_score' })
  metric_key: string;

  @ApiPropertyOptional({
    example: '건/년',
    description: '지표 단위',
    nullable: true,
  })
  unit: string | null;

  @ApiPropertyOptional({
    example: 124,
    description: '지표 값',
    nullable: true,
  })
  display_value: number | string | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  top_percent: number | null;

  @ApiPropertyOptional({ enum: ['top', 'bottom'], nullable: true })
  percentile_label: 'top' | 'bottom' | null;

  @ApiPropertyOptional({ nullable: true })
  display_percent: number | null;

  @ApiPropertyOptional({
    description: '지표 상위/하위 퍼센트',
    type: RegionAnalysisPercentileResponseDto,
    nullable: true,
  })
  percentile: RegionAnalysisPercentileResponseDto | null;

  @ApiPropertyOptional({
    example: 'noise_complaint_count',
    description: '도움말/툴팁 연결 키',
    nullable: true,
  })
  tooltip_key: string | null;

  @ApiPropertyOptional({
    example: '소음 민원 발생 정도를 나타내는 지표입니다.',
    description: '지표 설명',
    nullable: true,
  })
  description: string | null;
}

export class RegionAnalysisSummaryResponseDto {
  @ApiPropertyOptional({
    example:
      '심야 민원 비율이 서울 평균 대비 낮아 야간 생활 소음은 양호하나, 교통 소음 민원은 상위권입니다.',
    description: '카테고리 분석 설명 문장',
    nullable: true,
  })
  description: string | null;

  @ApiProperty({ type: [String] })
  mentioned_metrics: string[];
}

export class RegionAnalysisDemographicItemResponseDto {
  @ApiProperty({ example: '30-40대', description: '인구특성 항목명' })
  label: string;

  @ApiPropertyOptional({
    example: 34.2,
    description: '비율',
    nullable: true,
  })
  ratio: number | null;
}

export class RegionAnalysisDemographicsResponseDto {
  @ApiProperty({
    description: '연령대별 비율',
    type: [RegionAnalysisDemographicItemResponseDto],
  })
  age_groups: RegionAnalysisDemographicItemResponseDto[];

  @ApiPropertyOptional({
    example: 12345,
    description: '전체 인구',
    nullable: true,
  })
  total: number | null;

  @ApiPropertyOptional({
    example: 11980,
    description: '내국인 인구',
    nullable: true,
  })
  domestic: number | null;

  @ApiPropertyOptional({
    example: 365,
    description: '외국인 인구',
    nullable: true,
  })
  foreign: number | null;

  @ApiPropertyOptional({
    example: 97.04,
    description: '내국인 비율',
    nullable: true,
  })
  domestic_ratio: number | null;

  @ApiPropertyOptional({
    example: 2.96,
    description: '외국인 비율',
    nullable: true,
  })
  foreign_ratio: number | null;

  @ApiPropertyOptional({
    example: 3.1,
    description: '외국인 거주자 비율',
    nullable: true,
  })
  foreign_resident_ratio: number | null;

  @ApiPropertyOptional({
    example: 48.5,
    description: '1인 가구 비율',
    nullable: true,
  })
  single_household_ratio: number | null;
}

export class RegionAnalysisRentByHousingTypeResponseDto {
  @ApiProperty({
    example: 'villa',
    description: '주거 유형',
    enum: ['villa', 'officetel', 'apartment'],
  })
  housing_type: 'villa' | 'officetel' | 'apartment';

  @ApiPropertyOptional({
    example: 41,
    description: '해당 지역의 계약 유형별 평균 거주비',
    nullable: true,
  })
  average_value: number | null;

  @ApiPropertyOptional({
    example: 48,
    description: '서울시의 계약 유형별 평균 거주비',
    nullable: true,
  })
  seoul_average_value: number | null;
}

export class RegionAnalysisResponseDto {
  @ApiProperty({ example: '1130510100', description: '법정동 코드' })
  region_code: string;

  @ApiProperty({ example: '수유동', description: '법정동 이름' })
  region_name: string;

  @ApiPropertyOptional({ example: '11', description: '시도 코드', nullable: true })
  sido_code: string | null;

  @ApiPropertyOptional({
    example: '서울특별시',
    description: '시도 이름',
    nullable: true,
  })
  sido_name: string | null;

  @ApiProperty({ example: '11305', description: '시군구 코드' })
  sigungu_code: string;

  @ApiPropertyOptional({
    example: '강북구',
    description: '시군구 이름',
    nullable: true,
  })
  sigungu_name: string | null;

  @ApiProperty({
    example: 'noise',
    description: '분석 카테고리',
    enum: ['housing', 'traffic', 'convenience', 'safety', 'noise', 'demographics'],
  })
  category: string;

  @ApiPropertyOptional({
    example: '2026.06',
    description: '분석 데이터 버전',
    nullable: true,
  })
  data_version: string | null;

  @ApiPropertyOptional({
    example: 70,
    description: '카테고리 점수. demographics는 null입니다.',
    nullable: true,
  })
  score: number | null;

  @ApiPropertyOptional({
    description: '카테고리 점수 상위/하위 퍼센트',
    type: RegionAnalysisPercentileResponseDto,
    nullable: true,
  })
  percentile: RegionAnalysisPercentileResponseDto | null;

  @ApiProperty({
    description: '법정동/시군구/서울시 비교 점수',
    type: RegionAnalysisComparisonResponseDto,
  })
  comparison: RegionAnalysisComparisonResponseDto;

  @ApiProperty({
    description: '카테고리 상세 지표 목록',
    type: [RegionAnalysisMetricResponseDto],
  })
  metrics: RegionAnalysisMetricResponseDto[];

  @ApiProperty({
    description: '카테고리 분석 요약',
    type: RegionAnalysisSummaryResponseDto,
  })
  summary: RegionAnalysisSummaryResponseDto;

  @ApiProperty({
    description: '선택한 계약 유형의 주택 유형별 거주비. housing 카테고리에서 사용합니다.',
    type: [RegionAnalysisRentByHousingTypeResponseDto],
  })
  housing_cost_by_housing_type: RegionAnalysisRentByHousingTypeResponseDto[];

  @ApiPropertyOptional({ type: HousingCostDto, nullable: true })
  housing_cost: HousingCost | null;

  @ApiPropertyOptional({
    description: '인구특성 비율 데이터. category가 demographics일 때 사용합니다.',
    type: RegionAnalysisDemographicsResponseDto,
    nullable: true,
  })
  demographics: RegionAnalysisDemographicsResponseDto | null;
}
