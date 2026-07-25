import { ApiProperty } from '@nestjs/swagger';

class ErrorDetailDto {
  @ApiProperty({
    example: 'INVALID_PARAMETER',
    description: '에러 코드',
  })
  code: string;

  @ApiProperty({
    example: '잘못된 요청입니다.',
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
