import { Body, Controller, Delete, Get, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { errorResponseSchema } from '../common/swagger/error-response.schema';
import {
  DeleteRecentRegionSearchDto,
  SaveRecentRegionSearchDto,
} from './dto/recent-region-search.dto';
import { SaveRegionSearchClickDto } from './dto/region-search-click.dto';
import { RecentRegionSearchQueryDto, SearchRegionsQueryDto } from './dto/region-query.dto';
import {
  RecentRegionSearchesResponseDto,
  RegionSearchClickMessageResponseDto,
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
    content: {
      'application/json': {
        examples: {
          invalidKeyword: {
            summary: '검색어 누락',
            value: {
              error: {
                code: 'INVALID_KEYWORD',
                message: '검색어를 입력해주세요.',
              },
            },
          },
          invalidSort: {
            summary: '정렬 기준 오류',
            value: {
              error: {
                code: 'INVALID_SORT',
                message: '유효하지 않은 정렬 기준입니다.',
              },
            },
          },
        },
      },
    },
  })
  @ApiNotFoundResponse({
    description: '세션 정보 없음',
    schema: errorResponseSchema('SESSION_NOT_FOUND', '세션 정보를 찾을 수 없습니다.'),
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
    schema: errorResponseSchema('INVALID_KEYWORD', '검색어를 입력해주세요.'),
  })
  @ApiNotFoundResponse({
    description: '세션 정보 없음',
    schema: errorResponseSchema('SESSION_NOT_FOUND', '세션 정보를 찾을 수 없습니다.'),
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
    schema: errorResponseSchema('INVALID_INPUT', '입력값이 올바르지 않습니다.'),
  })
  @ApiNotFoundResponse({
    description: '세션 정보 없음',
    schema: errorResponseSchema('SESSION_NOT_FOUND', '세션 정보를 찾을 수 없습니다.'),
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
    schema: errorResponseSchema('INVALID_INPUT', '입력값이 올바르지 않습니다.'),
  })
  @ApiNotFoundResponse({
    description: '세션 정보 없음',
    schema: errorResponseSchema('SESSION_NOT_FOUND', '세션 정보를 찾을 수 없습니다.'),
  })
  deleteRecentRegionSearch(
    @Body() body: DeleteRecentRegionSearchDto,
  ): Promise<RegionSearchMessageResponseDto> {
    return this.regionService.deleteRecentRegionSearch(body);
  }

  @Post('clicks')
  @ApiOperation({ summary: '지역 검색 결과 클릭 로그 저장' })
  @ApiCreatedResponse({
    description: '지역 검색 클릭 로그 저장 성공',
    type: RegionSearchClickMessageResponseDto,
  })
  @ApiBadRequestResponse({
    description: '입력값 검증 실패',
    schema: errorResponseSchema('INVALID_INPUT', '입력값이 올바르지 않습니다.'),
  })
  @ApiNotFoundResponse({
    description: '지역 또는 세션 정보 없음',
    content: {
      'application/json': {
        examples: {
          regionNotFound: {
            summary: '지역 정보 없음',
            value: {
              error: {
                code: 'REGION_NOT_FOUND',
                message: '해당 지역을 찾을 수 없습니다.',
              },
            },
          },
          sessionNotFound: {
            summary: '세션 정보 없음',
            value: {
              error: {
                code: 'SESSION_NOT_FOUND',
                message: '세션 정보를 찾을 수 없습니다.',
              },
            },
          },
        },
      },
    },
  })
  saveRegionSearchClick(
    @Body() body: SaveRegionSearchClickDto,
  ): Promise<RegionSearchClickMessageResponseDto> {
    return this.regionService.saveRegionSearchClick(body);
  }
}
