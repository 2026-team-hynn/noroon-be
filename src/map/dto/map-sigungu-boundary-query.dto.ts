import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Matches } from 'class-validator';

export class MapSigunguBoundariesQueryDto {
  @ApiPropertyOptional({
    example: '11',
    description: '시도 코드. 기본값은 서울특별시 코드 11입니다.',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{2}$/)
  sido_code?: string;

  @ApiPropertyOptional({
    example: '126.8,37.4,127.2,37.7',
    description: '지도 영역 좌표. min_lng,min_lat,max_lng,max_lat 형식입니다.',
  })
  @IsOptional()
  @IsString()
  bounds?: string;

  @ApiPropertyOptional({
    example: true,
    description: '경계 좌표를 지도 표시용으로 단순화할지 여부. 기본값은 true입니다.',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  simplify?: boolean;
}

export class MapSigunguBoundaryQueryDto {
  @ApiPropertyOptional({
    example: false,
    description: '경계 좌표를 지도 표시용으로 단순화할지 여부. 기본값은 false입니다.',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  simplify?: boolean;
}
