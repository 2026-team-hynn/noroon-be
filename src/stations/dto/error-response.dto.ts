import { ApiProperty } from '@nestjs/swagger';

class ErrorDetailDto {
  @ApiProperty({
    example: 'INVALID_KEYWORD',
    description: '에러 코드',
  })
  code: string;

  @ApiProperty({
    example: '검색어를 입력해주세요.',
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
