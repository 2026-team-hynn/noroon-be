import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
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
  TrendingRegionsQueryDto,
} from './dto/region-query.dto';
import {
  RegionAnalysisResponseDto,
  RegionDetailResponseDto,
  RegionsResponseDto,
  TrendingRegionsResponseDto,
} from './dto/region-response.dto';
import { errorResponseSchema } from '../common/swagger/error-response.schema';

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
    schema: errorResponseSchema('INVALID_INPUT', '입력값이 올바르지 않습니다.'),
  })
  findRegions(@Query() query: RegionsQueryDto): Promise<RegionsResponseDto> {
    return this.regionService.findRegions(query);
  }

  @Get('trending')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => {
        const hasPeriodError = errors.some((error) => error.property === 'period');

        return new BadRequestException({
          error: hasPeriodError
            ? {
                code: 'INVALID_PERIOD',
                message: '유효하지 않은 집계 기간입니다.',
              }
            : {
                code: 'INVALID_PARAMETER',
                message: '잘못된 요청입니다.',
              },
        });
      },
    }),
  )
  @ApiOperation({ summary: '요즘 뜨는 동네 조회' })
  @ApiOkResponse({
    description: '요즘 뜨는 동네 조회 성공',
    type: TrendingRegionsResponseDto,
  })
  @ApiBadRequestResponse({
    description: '입력값 검증 실패',
    content: {
      'application/json': {
        examples: {
          invalidPeriod: {
            summary: '집계 기간 오류',
            value: {
              error: {
                code: 'INVALID_PERIOD',
                message: '유효하지 않은 집계 기간입니다.',
              },
            },
          },
          invalidParameter: {
            summary: '요청 파라미터 오류',
            value: {
              error: {
                code: 'INVALID_PARAMETER',
                message: '잘못된 요청입니다.',
              },
            },
          },
        },
      },
    },
  })
  findTrendingRegions(
    @Query() query: TrendingRegionsQueryDto,
  ): Promise<TrendingRegionsResponseDto> {
    return this.regionService.findTrendingRegions(query);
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
    schema: errorResponseSchema('INVALID_INPUT', '입력값이 올바르지 않습니다.'),
  })
  @ApiNotFoundResponse({
    description: '지역 정보 없음',
    schema: errorResponseSchema('REGION_NOT_FOUND', '해당 지역을 찾을 수 없습니다.'),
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
    schema: errorResponseSchema('INVALID_INPUT', '입력값이 올바르지 않습니다.'),
  })
  @ApiNotFoundResponse({
    description: '지역 정보 없음',
    schema: errorResponseSchema('REGION_NOT_FOUND', '해당 지역을 찾을 수 없습니다.'),
  })
  findRegionDetail(
    @Param() param: RegionCodePathDto,
    @Query() query: RegionDetailQueryDto,
  ): Promise<RegionDetailResponseDto> {
    return this.regionService.findRegionDetail(
      param.region_code,
      query.session_id,
      query.contract_type,
    );
  }
}
