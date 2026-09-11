import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class MapBoundariesQueryDto {
  @ApiPropertyOptional({
    example: '11110',
    description: '서울시 시군구 코드',
  })
  @IsOptional()
  @IsString()
  sigungu_code?: string;

  @ApiPropertyOptional({
    example: '1111017100,1111017400',
    description: '조회할 법정동 코드 목록. 콤마로 구분합니다.',
  })
  @IsOptional()
  @IsString()
  region_codes?: string;

  @ApiPropertyOptional({
    example: false,
    description: '점수 정보 포함 여부. 기본값은 false입니다.',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  include_score?: boolean;
}
