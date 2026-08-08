import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsUUID,
} from 'class-validator';

export const RECOMMENDATION_PRIORITY_CATEGORY_VALUES = [
  'traffic',
  'convenience',
  'safety',
  'noise',
] as const;

export type RecommendationPriorityCategory =
  (typeof RECOMMENDATION_PRIORITY_CATEGORY_VALUES)[number];

export class CreateRecommendationDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비로그인 사용자 세션 ID',
  })
  @IsUUID()
  session_id: string;

  @ApiProperty({
    example: ['traffic', 'convenience', 'safety', 'noise'],
    description: '사용자가 정렬한 중요도 순서',
    enum: RECOMMENDATION_PRIORITY_CATEGORY_VALUES,
    isArray: true,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMinSize(4)
  @ArrayMaxSize(4)
  @ArrayUnique()
  @IsIn(RECOMMENDATION_PRIORITY_CATEGORY_VALUES, { each: true })
  priority_categories: RecommendationPriorityCategory[];
}
