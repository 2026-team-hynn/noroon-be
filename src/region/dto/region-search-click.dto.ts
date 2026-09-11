import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, Length } from 'class-validator';

export class SaveRegionSearchClickDto {
  @ApiPropertyOptional({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비로그인 사용자 세션 ID',
  })
  @IsOptional()
  @IsUUID()
  session_id?: string;

  @ApiPropertyOptional({
    example: '2호선',
    description: '사용자가 입력한 검색어',
  })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiProperty({
    example: '1174010700',
    description: '사용자가 클릭/진입한 법정동 코드',
  })
  @IsString()
  @Length(10, 10)
  region_code: string;
}
