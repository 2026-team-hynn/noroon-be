import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StationItemResponseDto {
  @ApiProperty({
    example: 'station_001',
    description: '지하철역 ID',
  })
  station_id: string;

  @ApiProperty({
    example: '서울역',
    description: '지하철역 이름',
  })
  station_name: string;

  @ApiProperty({
    example: ['1', '4', '경의중앙', '공항철도'],
    description: '지하철 호선 목록',
    type: [String],
  })
  lines: string[];

  @ApiPropertyOptional({
    example: 1.4,
    description: '현재 위치 기준 거리(km)',
    nullable: true,
  })
  distance_km: number | null;
}

export class SearchStationsResponseDto {
  @ApiProperty({
    example: '서울',
    description: '검색어',
  })
  keyword: string;

  @ApiProperty({
    description: '지하철역 검색 결과',
    type: [StationItemResponseDto],
  })
  stations: StationItemResponseDto[];
}
