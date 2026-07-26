import { Body, Controller, Delete, Get, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../map/dto/error-response.dto';
import {
  DeleteRecentRegionSearchDto,
  SaveRecentRegionSearchDto,
} from './dto/recent-region-search.dto';
import { RecentRegionSearchQueryDto, SearchRegionsQueryDto } from './dto/region-query.dto';
import {
  RecentRegionSearchesResponseDto,
  RegionSearchMessageResponseDto,
  SearchRegionsResponseDto,
} from './dto/region-response.dto';
import { RegionService } from './region.service';

@ApiTags('region')
@Controller('search/regions')
export class SearchRegionsController {
  constructor(private readonly regionService: RegionService) {}

  @Get()
  @ApiOperation({ summary: '지역 검색' })
  @ApiOkResponse({
    description: '지역 검색 성공',
    type: SearchRegionsResponseDto,
  })
  @ApiBadRequestResponse({
    description: '검색어 누락 또는 입력값 검증 실패',
    type: ErrorResponseDto,
  })
  searchRegions(@Query() query: SearchRegionsQueryDto): Promise<SearchRegionsResponseDto> {
    return this.regionService.searchRegions(query);
  }

  @Post('recent')
  @ApiOperation({ summary: '최근 지역 검색어 저장' })
  @ApiCreatedResponse({
    description: '최근 지역 검색어 저장 성공',
    type: RegionSearchMessageResponseDto,
  })
  @ApiBadRequestResponse({
    description: '검색어 누락 또는 입력값 검증 실패',
    type: ErrorResponseDto,
  })
  saveRecentRegionSearch(
    @Body() body: SaveRecentRegionSearchDto,
  ): Promise<RegionSearchMessageResponseDto> {
    return this.regionService.saveRecentRegionSearch(body);
  }

  @Get('recent')
  @ApiOperation({ summary: '최근 지역 검색어 조회' })
  @ApiOkResponse({
    description: '최근 지역 검색어 조회 성공',
    type: RecentRegionSearchesResponseDto,
  })
  @ApiBadRequestResponse({
    description: '입력값 검증 실패',
    type: ErrorResponseDto,
  })
  findRecentRegionSearches(
    @Query() query: RecentRegionSearchQueryDto,
  ): Promise<RecentRegionSearchesResponseDto> {
    return this.regionService.findRecentRegionSearches(query);
  }

  @Delete('recent')
  @ApiOperation({ summary: '최근 지역 검색어 삭제' })
  @ApiOkResponse({
    description: '최근 지역 검색어 삭제 성공',
    type: RegionSearchMessageResponseDto,
  })
  @ApiBadRequestResponse({
    description: '입력값 검증 실패',
    type: ErrorResponseDto,
  })
  deleteRecentRegionSearch(
    @Body() body: DeleteRecentRegionSearchDto,
  ): Promise<RegionSearchMessageResponseDto> {
    return this.regionService.deleteRecentRegionSearch(body);
  }
}
