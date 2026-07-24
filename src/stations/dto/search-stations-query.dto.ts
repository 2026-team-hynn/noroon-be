import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsLatitude, IsLongitude, IsOptional, IsString } from 'class-validator';

export class SearchStationsQueryDto {
  @ApiProperty({
    example: '서울',
    description: '지하철역 검색어',
  })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({
    example: 37.5665,
    description: '현재 위치 위도',
  })
  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  lat?: number;

  @ApiPropertyOptional({
    example: 126.978,
    description: '현재 위치 경도',
  })
  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  lng?: number;
}
