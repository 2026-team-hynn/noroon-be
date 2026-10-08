import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';

export class MapRegionsQueryDto {
  @ApiPropertyOptional({ enum: ['jeonse', 'monthly'] })
  @IsOptional()
  @IsString()
  contract_type?: string;
  @ApiPropertyOptional({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '개인 조건 반영용 세션 ID',
  })
  @IsOptional()
  @IsUUID()
  session_id?: string;

  @ApiPropertyOptional({
    example: '11',
    description: '시도 코드. 현재 서비스는 서울시(11)만 조회합니다.',
  })
  @IsOptional()
  @IsString()
  sido_code?: string;

  @ApiPropertyOptional({
    example: '11305',
    description: '서울시 내 시군구 코드',
  })
  @IsOptional()
  @IsString()
  sigungu_code?: string;

  @ApiPropertyOptional({
    example: '37.45,126.90,37.70,127.20',
    description: '지도 영역 좌표(min_lat,min_lng,max_lat,max_lng)',
  })
  @IsOptional()
  @IsString()
  bounds?: string;

  @ApiPropertyOptional({
    example: '수유',
    description: '지역명 검색어',
  })
  @IsOptional()
  @IsString()
  keyword?: string;
}
