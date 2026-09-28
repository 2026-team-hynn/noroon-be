import { InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Session } from '../sessions/entities/session.entity';
import { Onboarding } from './entities/onboarding.entity';
import { OnboardingService } from './onboarding.service';

describe('OnboardingService', () => {
  let service: OnboardingService;
  let onboardingRepository: jest.Mocked<
    Pick<Repository<Onboarding>, 'create' | 'findOne' | 'save'>
  >;
  let sessionsRepository: jest.Mocked<Pick<Repository<Session>, 'findOne'>>;

  beforeEach(() => {
    onboardingRepository = {
      create: jest.fn(),
      findOne: jest.fn(),
      save: jest.fn(),
    };
    sessionsRepository = {
      findOne: jest.fn(),
    };

    service = new OnboardingService(
      onboardingRepository as unknown as Repository<Onboarding>,
      sessionsRepository as unknown as Repository<Session>,
    );
  });

  it('saves onboarding information for an existing session', async () => {
    const onboarding = {
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      depositBudget: 5000,
      monthlyBudget: 80,
      residencePeriodMonths: 24,
      targetStationId: 'station_0028',
      targetStationName: '잠실역',
      maxCommuteMinutes: null,
    } as Onboarding;

    sessionsRepository.findOne.mockResolvedValue({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
    } as Session);
    onboardingRepository.create.mockReturnValue(onboarding);
    onboardingRepository.save.mockResolvedValue(onboarding);

    await expect(
      service.saveOnboarding({
        session_id: '550e8400-e29b-41d4-a716-446655440000',
        deposit_budget: 5000,
        monthly_budget: 80,
        residence_period_months: 24,
        target_station_id: 'station_0028',
        target_station_name: '잠실역',
        max_commute_minutes: null,
      }),
    ).resolves.toEqual({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      message: '온보딩 정보가 저장되었습니다.',
    });
  });

  it('throws SESSION_NOT_FOUND when saving onboarding for a missing session', async () => {
    sessionsRepository.findOne.mockResolvedValue(null);

    await expect(
      service.saveOnboarding({
        session_id: '550e8400-e29b-41d4-a716-446655440000',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws ONBOARDING_SAVE_FAILED when onboarding save fails', async () => {
    sessionsRepository.findOne.mockResolvedValue({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
    } as Session);
    onboardingRepository.create.mockReturnValue({} as Onboarding);
    onboardingRepository.save.mockRejectedValue(new Error('save failed'));

    await expect(
      service.saveOnboarding({
        session_id: '550e8400-e29b-41d4-a716-446655440000',
      }),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('gets onboarding information by session id', async () => {
    const createdAt = new Date('2026-05-01T12:00:00.000Z');
    const updatedAt = new Date('2026-05-01T12:10:00.000Z');

    onboardingRepository.findOne.mockResolvedValue({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      depositBudget: 5000,
      monthlyBudget: 80,
      residencePeriodMonths: 24,
      targetStationId: 'station_0028',
      targetStationName: '잠실역',
      maxCommuteMinutes: null,
      createdAt,
      updatedAt,
    } as Onboarding);

    await expect(service.getOnboarding('550e8400-e29b-41d4-a716-446655440000')).resolves.toEqual({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      deposit_budget: 5000,
      monthly_budget: 80,
      residence_period_months: 24,
      target_station: {
        station_id: 'station_0028',
        station_name: '잠실역',
        lines: [],
      },
      max_commute_minutes: null,
      created_at: '2026-05-01T12:00:00.000Z',
      updated_at: '2026-05-01T12:10:00.000Z',
    });
  });

  it('updates onboarding information by session id', async () => {
    const onboarding = {
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      depositBudget: 5000,
      monthlyBudget: 80,
      residencePeriodMonths: 24,
      targetStationId: 'station_0001',
      targetStationName: '강남역',
      maxCommuteMinutes: 40,
    } as Onboarding;

    onboardingRepository.findOne.mockResolvedValue(onboarding);
    onboardingRepository.save.mockResolvedValue(onboarding);

    await expect(
      service.updateOnboarding('550e8400-e29b-41d4-a716-446655440000', {
        deposit_budget: 7000,
        monthly_budget: 90,
        residence_period_months: 18,
        target_station_id: 'station_0028',
        target_station_name: '잠실역',
        max_commute_minutes: null,
      }),
    ).resolves.toEqual({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      message: '온보딩 정보가 수정되었습니다.',
    });
    expect(onboardingRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        depositBudget: 7000,
        monthlyBudget: 90,
        residencePeriodMonths: 18,
        targetStationId: 'station_0028',
        targetStationName: '잠실역',
        maxCommuteMinutes: null,
      }),
    );
  });

  it('keeps existing values when update fields are omitted', async () => {
    const onboarding = {
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      depositBudget: 5000,
      monthlyBudget: 80,
      residencePeriodMonths: 24,
      targetStationId: 'station_0001',
      targetStationName: '강남역',
      maxCommuteMinutes: 40,
    } as Onboarding;

    onboardingRepository.findOne.mockResolvedValue(onboarding);
    onboardingRepository.save.mockResolvedValue(onboarding);

    await service.updateOnboarding('550e8400-e29b-41d4-a716-446655440000', {
      monthly_budget: 100,
    });

    expect(onboardingRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        depositBudget: 5000,
        monthlyBudget: 100,
        residencePeriodMonths: 24,
        targetStationId: 'station_0001',
        targetStationName: '강남역',
        maxCommuteMinutes: 40,
      }),
    );
  });

  it('clears every onboarding field when null is explicitly provided', async () => {
    const onboarding = {
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      depositBudget: 5000,
      monthlyBudget: 80,
      residencePeriodMonths: 24,
      targetStationId: 'station_0001',
      targetStationName: '강남역',
      maxCommuteMinutes: 40,
    } as Onboarding;

    onboardingRepository.findOne.mockResolvedValue(onboarding);
    onboardingRepository.save.mockResolvedValue(onboarding);

    await service.updateOnboarding('550e8400-e29b-41d4-a716-446655440000', {
      deposit_budget: null,
      monthly_budget: null,
      residence_period_months: null,
      target_station_id: null,
      target_station_name: null,
      max_commute_minutes: null,
    });

    expect(onboardingRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        depositBudget: null,
        monthlyBudget: null,
        residencePeriodMonths: null,
        targetStationId: null,
        targetStationName: null,
        maxCommuteMinutes: null,
      }),
    );
  });

  it('throws ONBOARDING_NOT_FOUND when updating missing onboarding information', async () => {
    onboardingRepository.findOne.mockResolvedValue(null);

    await expect(
      service.updateOnboarding('550e8400-e29b-41d4-a716-446655440000', {
        monthly_budget: 100,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws ONBOARDING_UPDATE_FAILED when onboarding update fails', async () => {
    onboardingRepository.findOne.mockResolvedValue({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
    } as Onboarding);
    onboardingRepository.save.mockRejectedValue(new Error('update failed'));

    await expect(
      service.updateOnboarding('550e8400-e29b-41d4-a716-446655440000', {
        monthly_budget: 100,
      }),
    ).rejects.toThrow(InternalServerErrorException);
  });
});
