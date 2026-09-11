import { ApiProperty } from '@nestjs/swagger';

export class HealthResponseDto {
  @ApiProperty({ example: 'UP', description: '서버 상태' })
  status: 'UP';

  @ApiProperty({
    example: '2026-05-01T12:00:00.000Z',
    description: '서버 현재 시각',
  })
  server_time: string;

  @ApiProperty({ example: '1.0.0', description: '서버 버전' })
  version: string;
}

export class HealthUnavailableResponseDto {
  @ApiProperty({ example: 'DOWN', description: '서버 상태' })
  status: 'DOWN';
}
