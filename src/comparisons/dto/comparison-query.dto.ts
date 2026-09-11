import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class ComparisonIdParamDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440002',
    description: '비교 결과 ID',
  })
  @IsUUID()
  comparison_id: string;
}
