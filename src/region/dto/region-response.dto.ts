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
