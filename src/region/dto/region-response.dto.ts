import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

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

  @ApiPropertyOptional({
    example: 56,
    description: '평균 월세(만원)',
    nullable: true,
  })
  average_monthly_rent: number | null;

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
  @ApiProperty({ example: 82, description: '주거비 점수' })
  housing: number;

  @ApiProperty({ example: 92, description: '소음 점수' })
  noise: number;

  @ApiProperty({ example: 92, description: '안전 점수' })
  safety: number;

  @ApiProperty({ example: 92, description: '생활 편의 점수' })
  convenience: number;

  @ApiProperty({ example: 78, description: '교육 점수' })
  education: number;

  @ApiProperty({ example: 54, description: '교통 점수' })
  traffic: number;

  @ApiProperty({ example: 82, description: '종합 점수' })
  base_score: number;
}

export class RegionDetailRankPercentileResponseDto {
  @ApiProperty({
    example: 'top',
    description: '상위/하위 방향',
    enum: ['top', 'bottom'],
  })
  direction: 'top' | 'bottom';

  @ApiProperty({ example: 28, description: '상위/하위 퍼센트' })
  percent: number;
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
    description: '해당 지역 평균 월세(만원)',
    nullable: true,
  })
  average_monthly_rent: number | null;

  @ApiPropertyOptional({
    example: 48,
    description: '서울시 평균 월세(만원)',
    nullable: true,
  })
  seoul_average_monthly_rent: number | null;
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

  @ApiPropertyOptional({
    example: 52,
    description: '평균 월세(만원)',
    nullable: true,
  })
  average_monthly_rent: number | null;

  @ApiPropertyOptional({
    example: 40,
    description: '기준 역까지 예상 소요시간(분)',
    nullable: true,
  })
  commute_minutes: number | null;
}

export class RegionDetailSimilarGroupsResponseDto {
  @ApiProperty({
    description: '점수 기준 유사 지역',
    type: [RegionDetailSimilarRegionResponseDto],
  })
  score: RegionDetailSimilarRegionResponseDto[];

  @ApiProperty({
    description: '월세 기준 유사 지역',
    type: [RegionDetailSimilarRegionResponseDto],
  })
  rent: RegionDetailSimilarRegionResponseDto[];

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

  @ApiPropertyOptional({
    example: 48,
    description: '평균 월세(만원)',
    nullable: true,
  })
  average_monthly_rent: number | null;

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
    description: '주거 유형별 평균 월세',
    type: [RegionDetailRentByHousingTypeResponseDto],
  })
  rent_by_housing_type: RegionDetailRentByHousingTypeResponseDto[];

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
