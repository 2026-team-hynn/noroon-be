import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ErrorResponseDto } from './dto/error-response.dto';
import { MapBoundariesQueryDto } from './dto/map-boundaries-query.dto';
import { MapRegionBoundaryQueryDto } from './dto/map-region-boundary-query.dto';
import {
  MapBoundaryItemResponseDto,
  MapBoundariesResponseDto,
} from './dto/map-boundary-response.dto';
import { MapRegionsQueryDto } from './dto/map-regions-query.dto';
import { MapRegionsResponseDto } from './dto/map-regions-response.dto';
import { MapService } from './map.service';

@ApiTags('map')
@Controller('map')
export class MapController {
  constructor(private readonly mapService: MapService) {}

  @Get('regions')
  @ApiOperation({ summary: '지도 화면 전용 지역 조회' })
  @ApiOkResponse({
    description: '지도 화면 지역 조회 성공',
    type: MapRegionsResponseDto,
  })
  @ApiBadRequestResponse({
    description: '입력값 검증 실패',
    type: ErrorResponseDto,
  })
  findMapRegions(@Query() query: MapRegionsQueryDto): Promise<MapRegionsResponseDto> {
    return this.mapService.findMapRegions(query);
  }

  @Get('boundaries')
  @ApiOperation({ summary: '지도 법정동 경계 목록 조회' })
  @ApiOkResponse({
    description: '지도 법정동 경계 목록 조회 성공',
    type: MapBoundariesResponseDto,
  })
  @ApiBadRequestResponse({
    description: '입력값 검증 실패',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: '지역 경계 정보 없음',
    type: ErrorResponseDto,
  })
  findBoundaries(@Query() query: MapBoundariesQueryDto): Promise<MapBoundariesResponseDto> {
    return this.mapService.findBoundaries(query);
  }

  @Get('regions/:region_code/boundary')
  @ApiOperation({ summary: '단일 법정동 경계 조회' })
  @ApiOkResponse({
    description: '단일 법정동 경계 조회 성공',
    type: MapBoundaryItemResponseDto,
  })
  @ApiBadRequestResponse({
    description: '입력값 검증 실패',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: '지역 경계 정보 없음',
    type: ErrorResponseDto,
  })
  findBoundary(
    @Param('region_code') regionCode: string,
    @Query() query: MapRegionBoundaryQueryDto,
  ): Promise<MapBoundaryItemResponseDto> {
    return this.mapService.findBoundary(regionCode, query);
  }
}
