import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, Length } from 'class-validator';

export class RegionCodeParamDto {
  @ApiProperty({
    example: '1168010100',
    description: '법정동 코드 (10자리)',
  })
  @IsString()
  @IsNotEmpty()
  @Length(10, 10)
  regionCode: string;
}

export class AdminCodeParamDto {
  @ApiProperty({
    example: '1168053000',
    description: '행정동 코드 (10자리)',
  })
  @IsString()
  @IsNotEmpty()
  @Length(10, 10)
  adminCode: string;
}
