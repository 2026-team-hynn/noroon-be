import {
  BadRequestException,
  Controller,
  Get,
  Query,
  UsePipes,
  ValidationError,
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
      exceptionFactory: createRankingsValidationException,
    }),
  )
  @ApiOperation({ summary: '랭킹 조회' })
  @ApiOkResponse({
    description: '랭킹 조회 성공',
    type: RankingsResponseDto,
    schema: {
      example: {
        category: 'overall',
        keyword: '2호선',
        page: 1,
        size: 20,
        total_count: 467,
        rankings: [
          {
            rank: 1,
            region_code: '1174010700',
            region_name: '암사동',
            sigungu_code: '11740',
            sigungu_name: '강동구',
            score: 82,
            housing_cost: { contract_type: 'monthly', value: 56, unit: '만원/월' },
            commute_minutes: 100,
            matched_subway_lines: ['2'],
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
    description: '입력값 검증 실패',
    content: {
      'application/json': {
        examples: {
          invalidCategory: {
            summary: '카테고리 값 오류',
            value: {
              error: {
                code: 'INVALID_CATEGORY',
                message: '유효하지 않은 카테고리입니다.',
              },
            },
          },
          invalidKeyword: {
            summary: '검색어 오류',
            value: {
              error: {
                code: 'INVALID_KEYWORD',
                message: '검색어가 올바르지 않습니다.',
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
  findRankings(@Query() query: RankingsQueryDto): Promise<RankingsResponseDto> {
    return this.rankingsService.findRankings(query);
  }
}

function createRankingsValidationException(errors: ValidationError[]): BadRequestException {
  const property = errors[0]?.property;
  const errorByProperty: Record<string, { code: string; message: string }> = {
    category: {
      code: 'INVALID_CATEGORY',
      message: '유효하지 않은 카테고리입니다.',
    },
    keyword: {
      code: 'INVALID_KEYWORD',
      message: '검색어가 올바르지 않습니다.',
    },
    sort: {
      code: 'INVALID_SORT',
      message: '유효하지 않은 정렬 기준입니다.',
    },
  };
  const error = errorByProperty[property] ?? {
    code: 'INVALID_PARAMETER',
    message: '잘못된 요청입니다.',
  };

  return new BadRequestException({
    error,
  });
}
