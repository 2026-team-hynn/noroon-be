import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class MapRegionItemResponseDto {
  @ApiProperty({
    example: '1174010700',
    description: '법정동 코드',
  })
  region_code: string;

  @ApiProperty({
    example: '암사동',
    description: '법정동 이름',
  })
  region_name: string;

  @ApiProperty({
    example: '11740',
    description: '시군구 코드',
  })
  sigungu_code: string;

  @ApiPropertyOptional({
    example: '강동구',
    description: '시군구 이름',
    nullable: true,
  })
  sigungu_name: string | null;

  @ApiProperty({
    example: '1174057000',
    description: '행정동 코드',
  })
  admin_code: string;

  @ApiProperty({
    example: '암사1동',
    description: '행정동 이름',
  })
  admin_name: string;

  @ApiPropertyOptional({
    example: 37.5501,
    description: '지역 중심 위도',
    nullable: true,
  })
  center_lat: number | null;

  @ApiPropertyOptional({
    example: 127.1276,
    description: '지역 중심 경도',
    nullable: true,
  })
  center_lng: number | null;

  @ApiPropertyOptional({
    example: 82,
    description: '노른 점수',
    nullable: true,
  })
  score: number | null;

  @ApiPropertyOptional({
    example: 56,
    description: '평균 월세(만원)',
    nullable: true,
  })
  average_monthly_rent: number | null;

  @ApiPropertyOptional({
    example: 100,
    description: '기준 역까지 통근 시간(분)',
    nullable: true,
  })
  commute_minutes: number | null;

  @ApiProperty({
    example: false,
    description: '비교함 포함 여부',
  })
  is_compared: boolean;
}

export class MapRegionsResponseDto {
  @ApiProperty({
    description: '지도 화면 지역 목록',
    type: [MapRegionItemResponseDto],
  })
  regions: MapRegionItemResponseDto[];
}
