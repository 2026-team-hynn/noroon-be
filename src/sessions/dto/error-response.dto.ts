import { ApiProperty } from '@nestjs/swagger';

class ErrorDetailDto {
  @ApiProperty({
    example: 'SESSION_CREATE_FAILED',
    description: '에러 코드',
  })
  code: string;

  @ApiProperty({
    example: '세션 생성에 실패했습니다.',
    description: '에러 메시지',
  })
  message: string;
}

export class ErrorResponseDto {
  @ApiProperty({
    description: '에러 상세 정보',
    type: ErrorDetailDto,
  })
  error: ErrorDetailDto;
}
