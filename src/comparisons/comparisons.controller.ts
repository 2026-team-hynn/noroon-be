import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { errorResponseSchema } from '../common/swagger/error-response.schema';
import { ComparisonIdParamDto } from './dto/comparison-query.dto';
import {
  ComparisonResultResponseDto,
  CreateComparisonResponseDto,
} from './dto/comparison-response.dto';
import { CreateComparisonDto } from './dto/create-comparison.dto';
import { ComparisonsService } from './comparisons.service';

@ApiTags('comparisons')
@Controller('comparisons')
export class ComparisonsController {
  constructor(private readonly comparisonsService: ComparisonsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: () =>
        new BadRequestException({
          error: {
            code: 'INVALID_REGION_COUNT',
            message: '비교는 2~3개 지역만 가능합니다.',
          },
        }),
    }),
  )
  @ApiOperation({ summary: '지역 비교 생성' })
  @ApiOkResponse({
    description: '지역 비교 생성 성공',
    type: CreateComparisonResponseDto,
  })
  @ApiBadRequestResponse({
    description: '비교 지역 개수 검증 실패',
    schema: errorResponseSchema('INVALID_REGION_COUNT', '비교는 2~3개 지역만 가능합니다.'),
  })
  @ApiNotFoundResponse({
    description: '비교 대상 지역 정보 없음',
    schema: errorResponseSchema('REGION_NOT_FOUND', '비교할 지역 정보를 찾을 수 없습니다.'),
  })
  createComparison(@Body() body: CreateComparisonDto): Promise<CreateComparisonResponseDto> {
    return this.comparisonsService.createComparison(body);
  }

  @Get(':comparison_id')
  @ApiOperation({ summary: '지역 비교 결과 조회' })
  @ApiOkResponse({
    description: '지역 비교 결과 조회 성공',
    type: ComparisonResultResponseDto,
  })
  @ApiNotFoundResponse({
    description: '비교 결과 없음',
    schema: errorResponseSchema('COMPARISON_NOT_FOUND', '비교 결과를 찾을 수 없습니다.'),
  })
  findComparisonResult(@Param() param: ComparisonIdParamDto): Promise<ComparisonResultResponseDto> {
    return this.comparisonsService.findComparisonResult(param.comparison_id);
  }
}
