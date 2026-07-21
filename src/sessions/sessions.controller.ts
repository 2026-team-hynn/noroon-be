import { Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBody,
  ApiInternalServerErrorResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CreateSessionDto } from './dto/create-session.dto';
import { ErrorResponseDto } from './dto/error-response.dto';
import { SessionResponseDto } from './dto/session-response.dto';
import { SessionsService } from './sessions.service';

@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '비로그인 사용자 세션 생성' })
  @ApiBody({ type: CreateSessionDto })
  @ApiOkResponse({
    description: '비로그인 사용자 세션 생성 성공',
    type: SessionResponseDto,
  })
  @ApiInternalServerErrorResponse({
    description: '세션 생성 실패',
    type: ErrorResponseDto,
  })
  createSession(): Promise<SessionResponseDto> {
    return this.sessionsService.createSession();
  }
}
