import { ApiProperty } from '@nestjs/swagger';

export class SessionResponseDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비로그인 사용자 세션 ID',
  })
  session_id: string;

  @ApiProperty({
    example: '2026-05-01T12:00:00Z',
    description: '세션 생성 시각',
  })
  created_at: string;
}
