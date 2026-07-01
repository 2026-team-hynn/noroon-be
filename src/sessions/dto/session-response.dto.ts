import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { HousingType } from '../entities/session.entity';
import { MonthlyRentRangeDto } from './monthly-rent-range.dto';

export class SessionResponseDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비로그인 사용자 세션 ID',
  })
  session_id: string;

  @ApiPropertyOptional({
    example: HousingType.ONE_ROOM,
    description: '희망 주거 형태',
    enum: HousingType,
  })
  housing_type: HousingType | null;

  @ApiPropertyOptional({
    example: {
      min: 30,
      max: 60,
    },
    description: '희망 월세 범위',
    type: MonthlyRentRangeDto,
    nullable: true,
  })
  monthly_rent_range: MonthlyRentRangeDto | null;

  @ApiProperty({
    example: '2026-05-01T12:00:00Z',
    description: '세션 생성 시각',
  })
  created_at: string;
}
