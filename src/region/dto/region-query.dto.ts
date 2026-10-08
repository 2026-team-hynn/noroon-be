import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

export const REGION_SEARCH_SORT_VALUES = [
  'relevance',
  'distance',
  'housing_cost',
  'target_station_distance',
] as const;

export type RegionSearchSort = (typeof REGION_SEARCH_SORT_VALUES)[number];

export const REGION_ANALYSIS_CATEGORY_VALUES = [
  'housing',
  'traffic',
  'convenience',
  'safety',
  'noise',
  'demographics',
] as const;

export type RegionAnalysisCategory = (typeof REGION_ANALYSIS_CATEGORY_VALUES)[number];

export const TRENDING_REGION_PERIOD_VALUES = ['daily', 'weekly', 'monthly'] as const;

export type TrendingRegionPeriod = (typeof TRENDING_REGION_PERIOD_VALUES)[number];

export class RegionsQueryDto {
  @ApiProperty({
    example: '11',
    description: '시도 코드',
    required: false,
  })
  @IsOptional()
  @IsString()
  sido_code?: string;

  @ApiProperty({
    example: '11305',
    description: '시군구 코드',
    required: false,
  })
  @IsOptional()
  @IsString()
  sigungu_code?: string;

  @ApiProperty({
    example: '수유',
    description: '지역 검색어',
    required: false,
  })
  @IsOptional()
  @IsString()
  keyword?: string;
}

export class SearchRegionsQueryDto {
  @ApiProperty({
    example: '수유',
    description: '지역명 검색어',
  })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '온보딩 조건 반영용 세션 ID',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  session_id?: string;

  @ApiProperty({ required: false, enum: ['jeonse', 'monthly'] })
  @IsOptional()
  @IsString()
  contract_type?: string;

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
    example: 'relevance',
    description: '정렬 기준',
    enum: REGION_SEARCH_SORT_VALUES,
    required: false,
  })
  @IsOptional()
  @IsIn(REGION_SEARCH_SORT_VALUES)
  sort?: RegionSearchSort;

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

export class RecentRegionSearchQueryDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비로그인 사용자 세션 ID',
  })
  @IsUUID()
  session_id: string;

  @ApiProperty({
    example: 10,
    description: '조회 개수',
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  size?: number;
}

export class TrendingRegionsQueryDto {
  @ApiProperty({
    example: 'weekly',
    description: '집계 기간',
    enum: TRENDING_REGION_PERIOD_VALUES,
    required: false,
  })
  @IsOptional()
  @IsIn(TRENDING_REGION_PERIOD_VALUES)
  period?: TrendingRegionPeriod;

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
    example: 10,
    description: '조회 개수',
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  size?: number;
}

export class RegionCodeParamDto {
  @ApiProperty({
    example: '1168010100',
    description: '법정동 코드 (10자리)',
  })
  @IsString()
  @IsNotEmpty()
  @Length(10, 10)
  regionCode: string;
}

export class RegionCodePathDto {
  @ApiProperty({
    example: '1168010100',
    description: '법정동 코드 (10자리)',
  })
  @IsString()
  @IsNotEmpty()
  @Length(10, 10)
  region_code: string;
}

export class RegionDetailQueryDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '온보딩 기준 역 통근시간 계산용 세션 ID',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  session_id?: string;

  @ApiProperty({ required: false, enum: ['jeonse', 'monthly'] })
  @IsOptional()
  @IsString()
  contract_type?: string;
}

export class RegionAnalysisQueryDto {
  @ApiProperty({
    example: 'noise',
    description: '분석 카테고리',
    enum: REGION_ANALYSIS_CATEGORY_VALUES,
  })
  @IsIn(REGION_ANALYSIS_CATEGORY_VALUES)
  category: RegionAnalysisCategory;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  session_id?: string;

  @ApiProperty({ required: false, enum: ['jeonse', 'monthly'] })
  @IsOptional()
  @IsString()
  contract_type?: string;
}

export class AdminCodeParamDto {
  @ApiProperty({
    example: '1168053000',
    description: '행정동 코드 (10자리)',
  })
  @IsString()
  @IsNotEmpty()
  @Length(10, 10)
  adminCode: string;
}
