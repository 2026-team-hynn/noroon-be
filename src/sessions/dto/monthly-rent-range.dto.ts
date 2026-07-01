import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, Min } from 'class-validator';

export class MonthlyRentRangeDto {
  @ApiPropertyOptional({
    example: 30,
    description: '최소 월세',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  min?: number;

  @ApiPropertyOptional({
    example: 60,
    description: '최대 월세',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  max?: number;
}
