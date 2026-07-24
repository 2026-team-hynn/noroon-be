import { Controller, Get, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ErrorResponseDto } from './dto/error-response.dto';
import { SearchStationsQueryDto } from './dto/search-stations-query.dto';
import { SearchStationsResponseDto } from './dto/station-response.dto';
import { StationsService } from './stations.service';

@ApiTags('stations')
@Controller('search/stations')
export class StationsController {
  constructor(private readonly stationsService: StationsService) {}

  @Get()
  @ApiOperation({ summary: '지하철역 검색' })
  @ApiOkResponse({
    description: '지하철역 검색 성공',
    type: SearchStationsResponseDto,
  })
  @ApiBadRequestResponse({
    description: '검색어 누락 또는 입력값 검증 실패',
    type: ErrorResponseDto,
  })
  searchStations(@Query() query: SearchStationsQueryDto): Promise<SearchStationsResponseDto> {
    return this.stationsService.searchStations(query);
  }
}
