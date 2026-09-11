import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class RecommendationRequestIdParamDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440001',
    description: '추천 요청 ID',
  })
  @IsUUID()
  request_id: string;
}
