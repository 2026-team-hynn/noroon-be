import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Session } from '../sessions/entities/session.entity';
import { CreateOnboardingDto } from './dto/create-onboarding.dto';
import { OnboardingResponseDto, SaveOnboardingResponseDto } from './dto/onboarding-response.dto';
import { Onboarding } from './entities/onboarding.entity';

@Injectable()
export class OnboardingService {
  constructor(
    @InjectRepository(Onboarding)
    private readonly onboardingRepository: Repository<Onboarding>,

    @InjectRepository(Session)
    private readonly sessionsRepository: Repository<Session>,
  ) {}

  async saveOnboarding(dto: CreateOnboardingDto): Promise<SaveOnboardingResponseDto> {
    await this.validateSession(dto.session_id);

    const onboarding = this.onboardingRepository.create({
      sessionId: dto.session_id,
      depositBudget: dto.deposit_budget ?? null,
      monthlyBudget: dto.monthly_budget ?? null,
      residencePeriodMonths: dto.residence_period_months ?? null,
      targetStationId: dto.target_station_id ?? null,
      targetStationName: dto.target_station_name ?? null,
      maxCommuteMinutes: dto.max_commute_minutes ?? null,
    });

    try {
      await this.onboardingRepository.save(onboarding);
    } catch {
      throw new InternalServerErrorException({
        error: {
          code: 'ONBOARDING_SAVE_FAILED',
          message: '온보딩 정보 저장에 실패했습니다.',
        },
      });
    }

    return {
      session_id: dto.session_id,
      message: '온보딩 정보가 저장되었습니다.',
    };
  }

  async getOnboarding(sessionId: string): Promise<OnboardingResponseDto> {
    const onboarding = await this.onboardingRepository.findOne({
      where: { sessionId },
    });

    if (!onboarding) {
      throw new NotFoundException({
        error: {
          code: 'SESSION_NOT_FOUND',
          message: '세션 정보를 찾을 수 없습니다.',
        },
      });
    }

    return this.toResponseDto(onboarding);
  }

  private async validateSession(sessionId: string): Promise<void> {
    const session = await this.sessionsRepository.findOne({
      where: { sessionId },
      select: ['sessionId'],
    });

    if (!session) {
      throw new NotFoundException({
        error: {
          code: 'SESSION_NOT_FOUND',
          message: '온보딩 정보를 찾을 수 없습니다.',
        },
      });
    }
  }

  private toResponseDto(onboarding: Onboarding): OnboardingResponseDto {
    const hasTargetStation =
      onboarding.targetStationId !== null || onboarding.targetStationName !== null;

    return {
      session_id: onboarding.sessionId,
      deposit_budget: onboarding.depositBudget,
      monthly_budget: onboarding.monthlyBudget,
      residence_period_months: onboarding.residencePeriodMonths,
      target_station: hasTargetStation
        ? {
            station_id: onboarding.targetStationId ?? '',
            station_name: onboarding.targetStationName ?? '',
            lines: [],
          }
        : null,
      max_commute_minutes: onboarding.maxCommuteMinutes,
      created_at: onboarding.createdAt.toISOString(),
      updated_at: onboarding.updatedAt.toISOString(),
    };
  }
}
