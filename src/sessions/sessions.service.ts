import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { CreateSessionDto } from './dto/create-session.dto';
import { SessionResponseDto } from './dto/session-response.dto';
import { Session } from './entities/session.entity';

@Injectable()
export class SessionsService {
  constructor(
    @InjectRepository(Session)
    private readonly sessionsRepository: Repository<Session>,
  ) {}

  async createSession(dto: CreateSessionDto): Promise<SessionResponseDto> {
    const rentRange = dto.monthly_rent_range;

    if (
      rentRange?.min !== undefined &&
      rentRange.max !== undefined &&
      rentRange.min > rentRange.max
    ) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_INPUT',
          message: '입력값이 올바르지 않습니다.',
        },
      });
    }

    const session = this.sessionsRepository.create({
      sessionId: randomUUID(),
      housingType: dto.housing_type ?? null,
      monthlyRentMin: rentRange?.min ?? null,
      monthlyRentMax: rentRange?.max ?? null,
    });

    const savedSession = await this.sessionsRepository.save(session);

    return this.toResponseDto(savedSession);
  }

  private toResponseDto(session: Session): SessionResponseDto {
    const hasRentRange = session.monthlyRentMin !== null || session.monthlyRentMax !== null;

    return {
      session_id: session.sessionId,
      housing_type: session.housingType,
      monthly_rent_range: hasRentRange
        ? {
            min: session.monthlyRentMin ?? undefined,
            max: session.monthlyRentMax ?? undefined,
          }
        : null,
      created_at: session.createdAt.toISOString(),
    };
  }
}
