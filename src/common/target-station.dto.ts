import { ApiProperty } from '@nestjs/swagger';

export interface TargetStationInfo {
  station_id: string;
  station_name: string;
  lines: string[];
}

export class TargetStationDto implements TargetStationInfo {
  @ApiProperty({ example: 'station_0222', description: '기준 지하철역 ID' })
  station_id: string;

  @ApiProperty({ example: '강남역', description: '기준 지하철역 이름' })
  station_name: string;

  @ApiProperty({ example: ['2', '신분당'], type: [String], description: '기준역 호선 목록' })
  lines: string[];
}
