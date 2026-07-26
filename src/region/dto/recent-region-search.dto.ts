import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class SaveRecentRegionSearchDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비로그인 사용자 세션 ID',
  })
  @IsUUID()
  session_id: string;

  @ApiProperty({
    example: '2호선',
    description: '검색어',
  })
  @IsString()
  @IsNotEmpty()
  keyword: string;
}

export class DeleteRecentRegionSearchDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비로그인 사용자 세션 ID',
  })
  @IsUUID()
  session_id: string;

  @ApiPropertyOptional({
    example: '2호선',
    description: '삭제할 검색어. 없으면 전체 삭제합니다.',
  })
  @IsOptional()
  @IsString()
  keyword?: string;
}
