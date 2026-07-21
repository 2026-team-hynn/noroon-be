import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { SessionResponseDto } from './dto/session-response.dto';
import { Session } from './entities/session.entity';

@Injectable()
export class SessionsService {
  constructor(
    @InjectRepository(Session)
    private readonly sessionsRepository: Repository<Session>,
  ) {}

  async createSession(): Promise<SessionResponseDto> {
    const session = this.sessionsRepository.create({
      sessionId: randomUUID(),
    });

    try {
      const savedSession = await this.sessionsRepository.save(session);

      return this.toResponseDto(savedSession);
    } catch {
      throw new InternalServerErrorException({
        error: {
          code: 'SESSION_CREATE_FAILED',
          message: '세션 생성에 실패했습니다.',
        },
      });
    }
  }

  private toResponseDto(session: Session): SessionResponseDto {
    return {
      session_id: session.sessionId,
      created_at: session.createdAt.toISOString(),
    };
  }
}
