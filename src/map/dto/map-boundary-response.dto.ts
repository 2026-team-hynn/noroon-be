import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { GeoJsonGeometry } from '../../region/entities/region-boundary.entity';

class GeoJsonGeometryDto {
  @ApiProperty({
    example: 'Polygon',
    description: 'GeoJSON Geometry 타입',
    enum: ['Polygon', 'MultiPolygon'],
  })
  type: 'Polygon' | 'MultiPolygon';

  @ApiProperty({
    example: [
      [
        [127.0123, 37.5741],
        [127.0131, 37.5762],
        [127.0165, 37.5754],
        [127.0123, 37.5741],
      ],
    ],
    description: 'GeoJSON 좌표 배열. [lng, lat] 순서입니다.',
  })
  coordinates: number[][][] | number[][][][];
}

export class MapBoundaryItemResponseDto {
  @ApiProperty({
    example: '1111017100',
    description: '법정동 코드',
  })
  region_code: string;

  @ApiProperty({
    example: '숭인동',
    description: '법정동 이름',
  })
  region_name: string;

  @ApiProperty({
    example: '11110',
    description: '시군구 코드',
  })
  sigungu_code: string;

  @ApiPropertyOptional({
    example: '종로구',
    description: '시군구 이름',
    nullable: true,
  })
  sigungu_name: string | null;

  @ApiPropertyOptional({
    example: 37.5752871,
    description: '법정동 중심 위도',
    nullable: true,
  })
  center_lat: number | null;

  @ApiPropertyOptional({
    example: 127.0152194,
    description: '법정동 중심 경도',
    nullable: true,
  })
  center_lng: number | null;

  @ApiPropertyOptional({
    example: 82.5,
    description: '노른 점수. include_score=true일 때 포함됩니다.',
    nullable: true,
  })
  score?: number | null;

  @ApiProperty({
    description: 'GeoJSON Geometry',
    type: GeoJsonGeometryDto,
  })
  geometry: GeoJsonGeometry;
}

export class MapBoundariesResponseDto {
  @ApiProperty({
    description: '법정동 경계 목록',
    type: [MapBoundaryItemResponseDto],
  })
  boundaries: MapBoundaryItemResponseDto[];
}
