import {
  BadRequestException,
  Controller,
  Get,
  Query,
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
import { RankingsQueryDto } from './dto/rankings-query.dto';
import { RankingsResponseDto } from './dto/rankings-response.dto';
import { RankingsService } from './rankings.service';

@ApiTags('rankings')
@Controller('rankings')
export class RankingsController {
  constructor(private readonly rankingsService: RankingsService) {}

  @Get()
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: () =>
        new BadRequestException({
          error: {
            code: 'INVALID_CATEGORY',
            message: '유효하지 않은 카테고리입니다.',
          },
        }),
    }),
  )
  @ApiOperation({ summary: '랭킹 조회' })
  @ApiOkResponse({
    description: '랭킹 조회 성공',
    type: RankingsResponseDto,
    schema: {
      example: {
        category: 'overall',
        page: 1,
        size: 20,
        total_count: 467,
        rankings: [
          {
            rank: 1,
            region_code: '1174010700',
            region_name: '암사동',
            sigungu_name: '강동구',
            score: 82,
            average_monthly_rent: 56,
            commute_minutes: 100,
            scores: {
              traffic: 43,
              convenience: 58,
              safety: 58,
              noise: 82,
            },
          },
        ],
      },
    },
  })
  @ApiBadRequestResponse({
    description: '카테고리 값 검증 실패',
    schema: errorResponseSchema('INVALID_CATEGORY', '유효하지 않은 카테고리입니다.'),
  })
  @ApiNotFoundResponse({
    description: '세션 정보 없음',
    schema: errorResponseSchema('SESSION_NOT_FOUND', '세션 정보를 찾을 수 없습니다.'),
  })
  findRankings(@Query() query: RankingsQueryDto): Promise<RankingsResponseDto> {
    return this.rankingsService.findRankings(query);
  }
}
