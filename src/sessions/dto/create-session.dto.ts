import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsOptional, ValidateNested } from 'class-validator';
import { HousingType } from '../entities/session.entity';
import { MonthlyRentRangeDto } from './monthly-rent-range.dto';

export class CreateSessionDto {
  @ApiPropertyOptional({
    example: HousingType.ONE_ROOM,
    description: '희망 주거 형태',
    enum: HousingType,
  })
  @IsOptional()
  @IsEnum(HousingType)
  housing_type?: HousingType;

  @ApiPropertyOptional({
    example: {
      min: 30,
      max: 60,
    },
    description: '희망 월세 범위',
    type: MonthlyRentRangeDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => MonthlyRentRangeDto)
  monthly_rent_range?: MonthlyRentRangeDto;
}
