import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CreateOnboardingDto } from './dto/create-onboarding.dto';
import { ErrorResponseDto } from './dto/error-response.dto';
import { OnboardingResponseDto, SaveOnboardingResponseDto } from './dto/onboarding-response.dto';
import { OnboardingService } from './onboarding.service';
import { SessionIdValidationPipe } from './pipes/session-id-validation.pipe';

@ApiTags('onboarding')
@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '온보딩 정보 저장' })
  @ApiBody({ type: CreateOnboardingDto })
  @ApiOkResponse({
    description: '온보딩 정보 저장 성공',
    type: SaveOnboardingResponseDto,
  })
  @ApiBadRequestResponse({
    description: '입력값 검증 실패',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: '세션 정보 없음',
    type: ErrorResponseDto,
  })
  @ApiInternalServerErrorResponse({
    description: '온보딩 정보 저장 실패',
    type: ErrorResponseDto,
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
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: '세션 정보 없음',
    type: ErrorResponseDto,
  })
  getOnboarding(
    @Param('session_id', SessionIdValidationPipe) sessionId: string,
  ): Promise<OnboardingResponseDto> {
    return this.onboardingService.getOnboarding(sessionId);
  }
}
