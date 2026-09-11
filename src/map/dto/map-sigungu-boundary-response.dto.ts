import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { GeoJsonGeometry } from '../../region/entities/region-boundary.entity';

class SigunguGeoJsonGeometryDto {
  @ApiProperty({
    example: 'MultiPolygon',
    description: 'GeoJSON Geometry 타입',
    enum: ['Polygon', 'MultiPolygon'],
  })
  type: 'Polygon' | 'MultiPolygon';

  @ApiProperty({
    example: [
      [
        [
          [126.9771, 37.5789],
          [126.9825, 37.5821],
          [126.989, 37.5753],
          [126.9771, 37.5789],
        ],
      ],
    ],
    description: 'GeoJSON 좌표 배열. [lng, lat] 순서입니다.',
  })
  coordinates: number[][][] | number[][][][];
}

export class MapSigunguBoundaryFeatureResponseDto {
  @ApiProperty({
    example: 'Feature',
    description: 'GeoJSON Feature 타입',
  })
  type: 'Feature';

  @ApiProperty({
    description: '시군구 경계 속성',
    example: {
      sigungu_code: '11305',
      sigungu_name: '강북구',
      sido_code: '11',
      sido_name: '서울특별시',
      center_lat: 37.6397,
      center_lng: 127.0256,
    },
  })
  properties: {
    sigungu_code: string;
    sigungu_name: string;
    sido_code: string;
    sido_name: string;
    center_lat: number | null;
    center_lng: number | null;
  };

  @ApiProperty({
    description: '시군구 경계 GeoJSON Geometry',
    type: SigunguGeoJsonGeometryDto,
  })
  geometry: GeoJsonGeometry;
}

export class MapSigunguBoundariesResponseDto {
  @ApiProperty({
    example: 'FeatureCollection',
    description: 'GeoJSON FeatureCollection 타입',
  })
  type: 'FeatureCollection';

  @ApiProperty({
    description: '시군구 경계 Feature 목록',
    type: [MapSigunguBoundaryFeatureResponseDto],
  })
  features: MapSigunguBoundaryFeatureResponseDto[];
}
