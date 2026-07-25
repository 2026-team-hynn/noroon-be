import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class MapRegionBoundaryQueryDto {
  @ApiPropertyOptional({
    example: false,
    description: '점수 정보 포함 여부. 기본값은 false입니다.',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  include_score?: boolean;
}
