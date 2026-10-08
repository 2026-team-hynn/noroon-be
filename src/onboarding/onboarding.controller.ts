import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { errorResponseSchema } from '../common/swagger/error-response.schema';
import { CreateOnboardingDto } from './dto/create-onboarding.dto';
import {
  OnboardingResponseDto,
  SaveOnboardingResponseDto,
  UpdateOnboardingResponseDto,
} from './dto/onboarding-response.dto';
import { UpdateOnboardingDto } from './dto/update-onboarding.dto';
import { OnboardingService } from './onboarding.service';
import { SessionIdValidationPipe } from './pipes/session-id-validation.pipe';

@ApiTags('onboarding')
@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Post()
  @ApiOperation({ summary: '온보딩 정보 저장' })
  @ApiBody({ type: CreateOnboardingDto })
  @ApiCreatedResponse({
    description: '온보딩 정보 저장 성공',
    type: SaveOnboardingResponseDto,
  })
  @ApiBadRequestResponse({
    description: '입력값 검증 실패',
    schema: errorResponseSchema(
      'INVALID_HOUSING_PREFERENCE',
      '계약 유형 또는 주거비 예산이 올바르지 않습니다.',
    ),
  })
  @ApiNotFoundResponse({
    description: '세션 정보 없음',
    schema: errorResponseSchema('SESSION_NOT_FOUND', '세션 정보를 찾을 수 없습니다.'),
  })
  @ApiInternalServerErrorResponse({
    description: '온보딩 정보 저장 실패',
    schema: errorResponseSchema('ONBOARDING_SAVE_FAILED', '온보딩 정보 저장에 실패했습니다.'),
  })
  saveOnboarding(@Body() dto: CreateOnboardingDto): Promise<SaveOnboardingResponseDto> {
    return this.onboardingService.saveOnboarding(dto);
  }

  @Get(':session_id')
  @ApiOperation({ summary: '온보딩 정보 조회' })
  @ApiParam({
    name: 'session_id',
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비로그인 사용자 세션 ID',
  })
  @ApiOkResponse({
    description: '온보딩 정보 조회 성공',
    type: OnboardingResponseDto,
  })
  @ApiBadRequestResponse({
    description: '유효하지 않은 세션 ID',
    schema: errorResponseSchema('INVALID_SESSION_ID', '유효하지 않은 세션 ID입니다.'),
  })
  @ApiNotFoundResponse({
    description: '세션 정보 없음',
    schema: errorResponseSchema('SESSION_NOT_FOUND', '세션 정보를 찾을 수 없습니다.'),
  })
  getOnboarding(
    @Param('session_id', SessionIdValidationPipe) sessionId: string,
  ): Promise<OnboardingResponseDto> {
    return this.onboardingService.getOnboarding(sessionId);
  }

  @Patch(':session_id')
  @ApiOperation({ summary: '온보딩 정보 수정' })
  @ApiParam({
    name: 'session_id',
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '비로그인 사용자 세션 ID',
  })
  @ApiBody({ type: UpdateOnboardingDto })
  @ApiOkResponse({
    description: '온보딩 정보 수정 성공',
    type: UpdateOnboardingResponseDto,
  })
  @ApiBadRequestResponse({
    description: '입력값 또는 세션 ID 검증 실패',
    content: {
      'application/json': {
        examples: {
          invalidInput: {
            summary: '입력값 검증 실패',
            value: {
              error: {
                code: 'INVALID_INPUT',
                message: '입력값이 올바르지 않습니다.',
              },
            },
          },
          invalidSessionId: {
            summary: '유효하지 않은 세션 ID',
            value: {
              error: {
                code: 'INVALID_SESSION_ID',
                message: '유효하지 않은 세션 ID입니다.',
              },
            },
          },
        },
      },
    },
  })
  @ApiNotFoundResponse({
    description: '온보딩 정보 없음',
    schema: errorResponseSchema('ONBOARDING_NOT_FOUND', '온보딩 정보를 찾을 수 없습니다.'),
  })
  @ApiInternalServerErrorResponse({
    description: '온보딩 정보 수정 실패',
    schema: errorResponseSchema('ONBOARDING_UPDATE_FAILED', '온보딩 정보 수정에 실패했습니다.'),
  })
  updateOnboarding(
    @Param('session_id', SessionIdValidationPipe) sessionId: string,
    @Body() dto: UpdateOnboardingDto,
  ): Promise<UpdateOnboardingResponseDto> {
    return this.onboardingService.updateOnboarding(sessionId, dto);
  }
}
