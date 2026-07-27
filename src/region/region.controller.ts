import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { RegionService } from './region.service';
import {
  AdminCodeParamDto,
  RegionAnalysisQueryDto,
  RegionCodeParamDto,
  RegionCodePathDto,
  RegionDetailQueryDto,
  RegionsQueryDto,
} from './dto/region-query.dto';
import {
  RegionAnalysisResponseDto,
  RegionDetailResponseDto,
  RegionsResponseDto,
} from './dto/region-response.dto';
import { ErrorResponseDto } from '../map/dto/error-response.dto';

@ApiTags('region')
@Controller('regions')
export class RegionController {
  constructor(private readonly regionService: RegionService) {}

  @Get()
  @ApiOperation({ summary: '지역 목록 조회' })
  @ApiOkResponse({
    description: '지역 목록 조회 성공',
    type: RegionsResponseDto,
  })
  @ApiBadRequestResponse({
    description: '입력값 검증 실패',
    type: ErrorResponseDto,
  })
  findRegions(@Query() query: RegionsQueryDto): Promise<RegionsResponseDto> {
    return this.regionService.findRegions(query);
  }

  @ApiOperation({ summary: '법정동 코드로 지역 조회 (행정동 매핑 포함)' })
  @Get('code/:regionCode')
  findByRegionCode(@Param() param: RegionCodeParamDto) {
    return this.regionService.findByRegionCode(param.regionCode);
  }

  @ApiOperation({ summary: '행정동 코드로 연결된 법정동 목록 조회' })
  @Get('admin/:adminCode')
  findByAdminCode(@Param() param: AdminCodeParamDto) {
    return this.regionService.findRegionsByAdminCode(param.adminCode);
  }

  @ApiOperation({ summary: '행정동 코드로 법정동 코드 목록만 조회 (점수 계산용)' })
  @Get('admin/:adminCode/region-codes')
  getRegionCodes(@Param() param: AdminCodeParamDto) {
    return this.regionService.getRegionCodesByAdminCode(param.adminCode);
  }

  @Get(':region_code/analysis')
  @ApiOperation({ summary: '지역 카테고리 분석 조회' })
  @ApiOkResponse({
    description: '지역 카테고리 분석 조회 성공',
    type: RegionAnalysisResponseDto,
  })
  @ApiBadRequestResponse({
    description: '입력값 검증 실패',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: '지역 정보 없음',
    type: ErrorResponseDto,
  })
  findRegionAnalysis(
    @Param() param: RegionCodePathDto,
    @Query() query: RegionAnalysisQueryDto,
  ): Promise<RegionAnalysisResponseDto> {
    return this.regionService.findRegionAnalysis(param.region_code, query);
  }

  @Get(':region_code')
  @ApiOperation({ summary: '지역 상세 조회' })
  @ApiQuery({
    name: 'session_id',
    required: false,
    description: '온보딩 기준 역 통근시간 계산용 세션 ID',
  })
  @ApiOkResponse({
    description: '지역 상세 조회 성공',
    type: RegionDetailResponseDto,
  })
  @ApiBadRequestResponse({
    description: '입력값 검증 실패',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: '지역 정보 없음',
    type: ErrorResponseDto,
  })
  findRegionDetail(
    @Param() param: RegionCodePathDto,
    @Query() query: RegionDetailQueryDto,
  ): Promise<RegionDetailResponseDto> {
    return this.regionService.findRegionDetail(param.region_code, query.session_id);
  }
}
