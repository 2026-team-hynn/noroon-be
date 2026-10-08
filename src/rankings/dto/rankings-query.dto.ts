import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export const RANKING_CATEGORY_VALUES = [
  'safety',
  'traffic',
  'convenience',
  'noise',
  'overall',
] as const;

export const RANKING_SORT_VALUES = [
  'overall',
  'housing_cost',
  'commute',
  'current_location',
] as const;

export type RankingCategory = (typeof RANKING_CATEGORY_VALUES)[number];
export type RankingSort = (typeof RANKING_SORT_VALUES)[number];

export class RankingsQueryDto {
  @ApiProperty({ required: false, enum: ['jeonse', 'monthly'] })
  @IsOptional()
  @IsString()
  contract_type?: string;
  @ApiProperty({
    example: 'overall',
    description: '랭킹 카테고리',
    enum: RANKING_CATEGORY_VALUES,
    required: false,
  })
  @IsOptional()
  @IsIn(RANKING_CATEGORY_VALUES)
  category?: RankingCategory;

  @ApiProperty({
    example: '2호선',
    description: '랭킹 검색어(지역구명 또는 지하철 호선)',
    required: false,
  })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiProperty({
    example: '11',
    description: '시도 코드',
    required: false,
  })
  @IsOptional()
  @IsString()
  sido_code?: string;

  @ApiProperty({
    example: '11740',
    description: '시군구 코드',
    required: false,
  })
  @IsOptional()
  @IsString()
  sigungu_code?: string;

  @ApiProperty({
    example: '2',
    description: '지하철 호선',
    required: false,
  })
  @IsOptional()
  @IsString()
  subway_line?: string;

  @ApiProperty({
    example: 'overall',
    description: '정렬 기준',
    enum: RANKING_SORT_VALUES,
    required: false,
  })
  @IsOptional()
  @IsIn(RANKING_SORT_VALUES)
  sort?: RankingSort;

  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '통근시간 개인화용 세션 ID',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  session_id?: string;

  @ApiProperty({
    example: 37.5665,
    description: '현재 위치 위도',
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  lat?: number;

  @ApiProperty({
    example: 126.978,
    description: '현재 위치 경도',
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  lng?: number;

  @ApiProperty({
    example: 1,
    description: '페이지 번호',
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiProperty({
    example: 20,
    description: '조회 개수',
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  size?: number;
}
