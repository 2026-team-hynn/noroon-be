import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Session } from '../sessions/entities/session.entity';
import { CreateOnboardingDto } from './dto/create-onboarding.dto';
import {
  OnboardingResponseDto,
  SaveOnboardingResponseDto,
  UpdateOnboardingResponseDto,
} from './dto/onboarding-response.dto';
import { UpdateOnboardingDto } from './dto/update-onboarding.dto';
import { Onboarding } from './entities/onboarding.entity';
import { isValidHousingBudget } from '../common/housing-contract';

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
    this.validateHousingPreference(dto.contract_type, dto.housing_budget);

    const onboarding = this.onboardingRepository.create({
      sessionId: dto.session_id,
      contractType: dto.contract_type,
      housingBudget: dto.housing_budget,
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
          code: 'ONBOARDING_NOT_FOUND',
          message: '온보딩 정보를 찾을 수 없습니다.',
        },
      });
    }

    return this.toResponseDto(onboarding);
  }

  async updateOnboarding(
    sessionId: string,
    dto: UpdateOnboardingDto,
  ): Promise<UpdateOnboardingResponseDto> {
    const onboarding = await this.onboardingRepository.findOne({
      where: { sessionId },
    });

    if (!onboarding) {
      throw new NotFoundException({
        error: {
          code: 'ONBOARDING_NOT_FOUND',
          message: '온보딩 정보를 찾을 수 없습니다.',
        },
      });
    }

    if (dto.contract_type === null) {
      this.invalidHousingPreference();
    }
    if (
      dto.contract_type !== undefined &&
      dto.contract_type !== onboarding.contractType &&
      dto.housing_budget === undefined
    ) {
      this.invalidHousingPreference();
    }
    this.validateHousingPreference(
      dto.contract_type ?? onboarding.contractType,
      dto.housing_budget !== undefined
        ? dto.housing_budget
        : onboarding.housingBudget === null
          ? null
          : Number(onboarding.housingBudget),
    );
    this.applyUpdate(onboarding, dto);

    try {
      await this.onboardingRepository.save(onboarding);
    } catch {
      throw new InternalServerErrorException({
        error: {
          code: 'ONBOARDING_UPDATE_FAILED',
          message: '온보딩 정보 수정에 실패했습니다.',
        },
      });
    }

    return {
      session_id: sessionId,
      message: '온보딩 정보가 수정되었습니다.',
    };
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
          message: '세션 정보를 찾을 수 없습니다.',
        },
      });
    }
  }

  private toResponseDto(onboarding: Onboarding): OnboardingResponseDto {
    const hasTargetStation =
      onboarding.targetStationId !== null || onboarding.targetStationName !== null;

    return {
      session_id: onboarding.sessionId,
      contract_type: onboarding.contractType,
      housing_budget: onboarding.housingBudget === null ? null : Number(onboarding.housingBudget),
      housing_budget_unit: onboarding.contractType === 'jeonse' ? '억원' : '만원/월',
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

  private applyUpdate(onboarding: Onboarding, dto: UpdateOnboardingDto): void {
    if (dto.contract_type !== undefined) onboarding.contractType = dto.contract_type;
    if (dto.housing_budget !== undefined) onboarding.housingBudget = dto.housing_budget;

    if (dto.target_station_id !== undefined) {
      onboarding.targetStationId = dto.target_station_id;
    }

    if (dto.target_station_name !== undefined) {
      onboarding.targetStationName = dto.target_station_name;
    }

    if (dto.max_commute_minutes !== undefined) {
      onboarding.maxCommuteMinutes = dto.max_commute_minutes;
    }
  }

  private validateHousingPreference(contractType: unknown, budget: unknown): void {
    if (!isValidHousingBudget(contractType, budget)) this.invalidHousingPreference();
  }

  private invalidHousingPreference(): never {
    throw new BadRequestException({
      error: {
        code: 'INVALID_HOUSING_PREFERENCE',
        message: '계약 유형 또는 주거비 예산이 올바르지 않습니다.',
      },
    });
  }
}
