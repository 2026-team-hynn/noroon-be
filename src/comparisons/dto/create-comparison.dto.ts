import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';

export class CreateComparisonDto {
  @ApiProperty({ required: false, enum: ['jeonse', 'monthly'] })
  @IsOptional()
  @IsString()
  contract_type?: string;
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비교함 저장 및 기준 역 소요시간 계산용 세션 ID',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  session_id?: string;

  @ApiProperty({
    example: ['1130510100', '1129013300', '1129013800'],
    description: '비교할 법정동 코드 목록',
    minItems: 2,
    maxItems: 3,
  })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @Length(10, 10, { each: true })
  region_codes: string[];
}
