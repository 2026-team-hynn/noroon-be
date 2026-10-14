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
  ApiGoneResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { errorResponseSchema } from '../common/swagger/error-response.schema';
import { CreateRecommendationDto } from './dto/create-recommendation.dto';
import {
  CreateRecommendationResponseDto,
  RecommendationResultResponseDto,
} from './dto/recommendation-response.dto';
import { RecommendationRequestIdParamDto } from './dto/recommendation-query.dto';
import { RecommendationsService } from './recommendations.service';

@ApiTags('recommendations')
@Controller('recommendations')
export class RecommendationsController {
  constructor(private readonly recommendationsService: RecommendationsService) {}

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
            code: 'INVALID_PRIORITY',
            message: '우선순위 값이 올바르지 않습니다.',
          },
        }),
    }),
  )
  @ApiOperation({ summary: '맞춤 지역 추천 생성' })
  @ApiOkResponse({
    description: '추천 생성 성공',
    type: CreateRecommendationResponseDto,
  })
  @ApiBadRequestResponse({
    description: '우선순위 값 검증 실패',
    schema: errorResponseSchema('INVALID_PRIORITY', '우선순위 값이 올바르지 않습니다.'),
  })
  @ApiNotFoundResponse({
    description: '세션 정보 없음',
    schema: errorResponseSchema('SESSION_NOT_FOUND', '온보딩 정보를 찾을 수 없습니다.'),
  })
  @ApiUnprocessableEntityResponse({
    description: '온보딩 조건에 맞는 추천 지역 없음',
    schema: {
      oneOf: [
        errorResponseSchema(
          'NO_REGION_WITHIN_HOUSING_BUDGET',
          '설정한 주거비 예산에 맞는 지역이 없습니다.',
        ),
        errorResponseSchema(
          'NO_REGION_WITHIN_COMMUTE_TIME',
          '설정한 최대 소요시간에 맞는 지역이 없습니다.',
        ),
      ],
    },
  })
  @ApiInternalServerErrorResponse({
    description: '추천 생성 실패',
    schema: errorResponseSchema('RECOMMENDATION_FAILED', '추천 생성에 실패했습니다.'),
  })
  createRecommendation(
    @Body() body: CreateRecommendationDto,
  ): Promise<CreateRecommendationResponseDto> {
    return this.recommendationsService.createRecommendation(body);
  }

  @Get(':request_id')
  @ApiOperation({
    summary: '추천 결과 조회',
    description:
      '세션 없이 request_id로 저장된 추천 결과를 조회합니다. 조회 과정에서 새 추천 결과를 생성하지 않습니다.',
  })
  @ApiOkResponse({
    description: '추천 결과 조회 성공',
    type: RecommendationResultResponseDto,
  })
  @ApiNotFoundResponse({
    description: '추천 결과 없음',
    schema: errorResponseSchema('RECOMMENDATION_NOT_FOUND', '추천 결과를 찾을 수 없습니다.'),
  })
  @ApiGoneResponse({
    description: '추천 결과 공유 링크 만료',
    schema: errorResponseSchema(
      'RECOMMENDATION_EXPIRED',
      '추천 결과 공유 링크가 만료되었습니다.',
    ),
  })
  findRecommendationResult(
    @Param() param: RecommendationRequestIdParamDto,
  ): Promise<RecommendationResultResponseDto> {
    return this.recommendationsService.findRecommendationResult(param.request_id);
  }
}
