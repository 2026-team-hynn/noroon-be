import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { Session } from '../sessions/entities/session.entity';
import { Onboarding } from './entities/onboarding.entity';
import { OnboardingService } from './onboarding.service';

const sessionId = '550e8400-e29b-41d4-a716-446655440000';

describe('OnboardingService v2', () => {
  let service: OnboardingService;
  let onboardingRepository: { create: jest.Mock; findOne: jest.Mock; save: jest.Mock };
  let sessionsRepository: { findOne: jest.Mock };

  beforeEach(() => {
    onboardingRepository = {
      create: jest.fn((value: Partial<Onboarding>) => value),
      findOne: jest.fn(),
      save: jest.fn((value: Onboarding) => value),
    };
    sessionsRepository = { findOne: jest.fn().mockResolvedValue({ sessionId }) };
    service = new OnboardingService(
      onboardingRepository as unknown as Repository<Onboarding>,
      sessionsRepository as unknown as Repository<Session>,
    );
  });

  it.each([
    ['jeonse', 3.5],
    ['monthly', 80],
    ['monthly', null],
  ] as const)('stores %s preference with its own budget unit', async (contractType, budget) => {
    await expect(
      service.saveOnboarding({
        session_id: sessionId,
        contract_type: contractType,
        housing_budget: budget,
      }),
    ).resolves.toEqual({ session_id: sessionId, message: '온보딩 정보가 저장되었습니다.' });
    expect(onboardingRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        contractType,
        housingBudget: budget,
      }),
    );
  });

  it.each([
    ['jeonse', 3.55],
    ['monthly', 80.5],
    ['invalid', 80],
    ['monthly', 0],
    ['monthly', undefined],
  ])('rejects invalid housing preference %s/%s', async (contractType, budget) => {
    await expect(
      service.saveOnboarding({
        session_id: sessionId,
        contract_type: contractType as 'jeonse',
        housing_budget: budget,
      }),
    ).rejects.toThrow(BadRequestException);
    expect(onboardingRepository.save).not.toHaveBeenCalled();
  });

  it('returns the budget with the selected unit', async () => {
    onboardingRepository.findOne.mockResolvedValue({
      sessionId,
      contractType: 'jeonse',
      housingBudget: '3.50',
      targetStationId: null,
      targetStationName: null,
      maxCommuteMinutes: null,
      createdAt: new Date('2026-10-09T00:00:00Z'),
      updatedAt: new Date('2026-10-09T00:00:00Z'),
    });
    await expect(service.getOnboarding(sessionId)).resolves.toMatchObject({
      contract_type: 'jeonse',
      housing_budget: 3.5,
      housing_budget_unit: '억원',
    });
  });

  it('requires a new budget when changing the contract type', async () => {
    onboardingRepository.findOne.mockResolvedValue({ contractType: 'monthly', housingBudget: 80 });
    await expect(service.updateOnboarding(sessionId, { contract_type: 'jeonse' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('accepts null as an unlimited budget when changing contract type', async () => {
    const onboarding = { contractType: 'monthly', housingBudget: 80 };
    onboardingRepository.findOne.mockResolvedValue(onboarding);
    await service.updateOnboarding(sessionId, { contract_type: 'jeonse', housing_budget: null });
    expect(onboardingRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ contractType: 'jeonse', housingBudget: null }),
    );
  });

  it('clears an existing budget when null is explicitly provided', async () => {
    const onboarding = { contractType: 'monthly', housingBudget: 80 };
    onboardingRepository.findOne.mockResolvedValue(onboarding);
    await service.updateOnboarding(sessionId, { housing_budget: null });
    expect(onboardingRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ contractType: 'monthly', housingBudget: null }),
    );
  });

  it('clears optional station fields without clearing the required budget', async () => {
    const onboarding = {
      contractType: 'monthly',
      housingBudget: 80,
      targetStationId: 'station_1',
      targetStationName: '역',
      maxCommuteMinutes: 30,
    };
    onboardingRepository.findOne.mockResolvedValue(onboarding);
    await service.updateOnboarding(sessionId, {
      target_station_id: null,
      target_station_name: null,
      max_commute_minutes: null,
    });
    expect(onboardingRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        housingBudget: 80,
        targetStationId: null,
        targetStationName: null,
        maxCommuteMinutes: null,
      }),
    );
  });

  it('distinguishes missing sessions and onboarding records', async () => {
    sessionsRepository.findOne.mockResolvedValue(null);
    await expect(
      service.saveOnboarding({
        session_id: sessionId,
        contract_type: 'monthly',
        housing_budget: 80,
      }),
    ).rejects.toThrow(NotFoundException);
    await expect(service.getOnboarding(sessionId)).rejects.toThrow(NotFoundException);
  });

  it('reports persistence failure after valid input', async () => {
    onboardingRepository.save.mockRejectedValue(new Error('write failed'));
    await expect(
      service.saveOnboarding({
        session_id: sessionId,
        contract_type: 'monthly',
        housing_budget: 80,
      }),
    ).rejects.toThrow(InternalServerErrorException);
  });
});
