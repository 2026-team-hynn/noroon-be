import {
  GoneException,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Region } from '../region/entities/region.entity';
import { RegionSnapshot } from '../region/entities/region-snapshot.entity';
import { RegionSummary } from '../region/entities/region-summary.entity';
import { Session } from '../sessions/entities/session.entity';
import { Station } from '../stations/entities/station.entity';
import { RecommendationRequestLog } from './entities/recommendation-request-log.entity';
import { RecommendationResultCache } from './entities/recommendation-result-cache.entity';
import { RecommendationsService } from './recommendations.service';

describe('RecommendationsService', () => {
  let service: RecommendationsService;
  let recommendationRequestLogRepository: jest.Mocked<
    Pick<Repository<RecommendationRequestLog>, 'save'>
  >;
  let recommendationResultCacheRepository: jest.Mocked<
    Pick<Repository<RecommendationResultCache>, 'save' | 'findOne'>
  >;
  let sessionRepository: jest.Mocked<Pick<Repository<Session>, 'exists'>>;
  let onboardingRepository: jest.Mocked<Pick<Repository<Onboarding>, 'findOne'>>;
  let regionRepository: jest.Mocked<Pick<Repository<Region>, 'find'>>;
  let regionSnapshotRepository: jest.Mocked<Pick<Repository<RegionSnapshot>, 'find'>>;
  let regionSummaryRepository: jest.Mocked<Pick<Repository<RegionSummary>, 'find'>>;
  let stationRepository: jest.Mocked<Pick<Repository<Station>, 'findOne'>>;

  beforeEach(() => {
    delete process.env.AI_SERVER_BASE_URL;
    recommendationRequestLogRepository = {
      save: jest.fn(),
    };
    recommendationResultCacheRepository = {
      save: jest.fn(),
      findOne: jest.fn(),
    };
    sessionRepository = {
      exists: jest.fn(),
    };
    onboardingRepository = {
      findOne: jest.fn(),
    };
    regionRepository = {
      find: jest.fn(),
    };
    regionRepository.find.mockResolvedValue([]);
    regionSnapshotRepository = {
      find: jest.fn(),
    };
    regionSnapshotRepository.find.mockResolvedValue([]);
    regionSummaryRepository = {
      find: jest.fn(),
    };
    stationRepository = {
      findOne: jest.fn(),
    };

    service = new RecommendationsService(
      recommendationRequestLogRepository as unknown as Repository<RecommendationRequestLog>,
      recommendationResultCacheRepository as unknown as Repository<RecommendationResultCache>,
      sessionRepository as unknown as Repository<Session>,
      onboardingRepository as unknown as Repository<Onboarding>,
      regionRepository as unknown as Repository<Region>,
      regionSnapshotRepository as unknown as Repository<RegionSnapshot>,
      regionSummaryRepository as unknown as Repository<RegionSummary>,
      stationRepository as unknown as Repository<Station>,
    );
  });

  it('creates recommendation results from priority categories', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    onboardingRepository.findOne.mockResolvedValue({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      contractType: 'monthly',
      housingBudget: 1000,
      targetStationId: 'station_222',
    } as Onboarding);
    stationRepository.findOne.mockResolvedValue({
      stationId: 'station_222',
      stationName: '강남역',
      lat: '37.6389000',
      lng: '127.0255000',
    } as Station);
    regionSummaryRepository.find.mockResolvedValue([
      {
        regionCode: '1130510100',
        summary: '교통 접근성이 우수한 지역',
        noiseScore: 0.6,
        safetyScore: 0.8,
        convenienceScore: 0.9,
        trafficScore: 0.95,
        baseScore: 0.82,
        featureVersion: '2026.06',
        region: {
          regionCode: '1130510100',
          regionName: '수유동',
          sigunguName: '강북구',
          sidoCode: '11',
          centerLat: '37.6389000',
          centerLng: '127.0255000',
        },
      } as RegionSummary,
      {
        regionCode: '1168010100',
        summary: '생활 편의시설이 많은 지역',
        noiseScore: 0.5,
        safetyScore: 0.7,
        convenienceScore: 0.75,
        trafficScore: 0.7,
        baseScore: 0.7,
        featureVersion: '2026.06',
        region: {
          regionCode: '1168010100',
          regionName: '역삼동',
          sigunguName: '강남구',
          sidoCode: '11',
          centerLat: '37.5001234',
          centerLng: '127.0364567',
        },
      } as RegionSummary,
    ]);
    regionSnapshotRepository.find.mockResolvedValue([
      createSnapshot({
        regionCode: '1130510100',
        regionName: '수유동',
        sigunguName: '강북구',
        centerLat: '37.6389000',
        centerLng: '127.0255000',
        noiseScore: 0.6,
        safetyScore: 0.8,
        convenienceScore: 0.9,
        trafficScore: 0.95,
        baseScore: 0.82,
        featureVersion: '2026.06',
        rowhouseRent: 50,
      }),
      createSnapshot({
        regionCode: '1168010100',
        regionName: '역삼동',
        sigunguName: '강남구',
        centerLat: '37.5001234',
        centerLng: '127.0364567',
        noiseScore: 0.5,
        safetyScore: 0.7,
        convenienceScore: 0.75,
        trafficScore: 0.7,
        baseScore: 0.7,
        featureVersion: '2026.06',
        rowhouseRent: 80,
      }),
    ]);

    const response = await service.createRecommendation({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      priority_categories: ['traffic', 'convenience', 'safety', 'noise'],
    });

    expect(response.request_id).toEqual(expect.any(String));
    expect(response).toMatchObject({
      target_station: {
        station_id: 'station_222',
        station_name: '강남역',
        lines: [],
      },
      expires_at: expect.any(String),
      persona_type: '멀리까지 내다보며 움직이는 기린',
      persona_title: '멀리까지 내다보며 움직이는',
      persona_animal: '기린',
      persona_description:
        '한발 앞서 내다보며 실용적으로 판단해요. 지금의 편리함뿐 아니라 앞으로의 동선까지 고려해 선택해요.',
    });
    expect(response.recommendations).toEqual([
      expect.objectContaining({
        rank: 1,
        region_code: '1130510100',
        region_name: '수유동',
        matching_score: 87,
        commute_minutes: 12,
        category_scores: {
          traffic: 95,
          convenience: 90,
          safety: 80,
          noise: 60,
        },
      }),
      expect.objectContaining({
        rank: 2,
        region_code: '1168010100',
      }),
    ]);
    expect(recommendationRequestLogRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: '550e8400-e29b-41d4-a716-446655440000',
        regionCode: '1130510100',
        resultRegionCodes: ['1130510100', '1168010100'],
        featureVersion: '2026.06',
        modelVersion: 'be-onboarding-priority-v2',
      }),
    );
    expect(recommendationResultCacheRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        cacheKey: response.request_id,
        regionCode: '1130510100',
        featureVersion: '2026.06',
        modelVersion: 'be-onboarding-priority-v2',
      }),
    );
  });

  it('uses Gangnam station as commute fallback when onboarding target station is null', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    onboardingRepository.findOne.mockResolvedValue({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      contractType: 'monthly',
      housingBudget: 1000,
      targetStationId: null,
      targetStationName: null,
      maxCommuteMinutes: null,
    } as Onboarding);
    stationRepository.findOne.mockResolvedValue({
      stationId: 'station_222',
      stationName: '강남역',
      lat: '37.6389000',
      lng: '127.0255000',
    } as Station);
    regionSummaryRepository.find.mockResolvedValue([]);
    regionSnapshotRepository.find.mockResolvedValue([
      createSnapshot({
        regionCode: '1130510100',
        regionName: '수유동',
        sigunguName: '강북구',
        centerLat: '37.6389000',
        centerLng: '127.0255000',
        noiseScore: 0.6,
        safetyScore: 0.8,
        convenienceScore: 0.9,
        trafficScore: 0.95,
        baseScore: 0.82,
        rowhouseRent: 50,
      }),
    ]);

    const response = await service.createRecommendation({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      priority_categories: ['traffic', 'convenience', 'safety', 'noise'],
    });

    expect(response.recommendations[0]).toMatchObject({
      region_code: '1130510100',
      commute_minutes: 12,
    });
    expect(stationRepository.findOne).toHaveBeenCalledWith({
      where: { stationName: '강남역' },
    });
  });

  it('does not filter candidates by housing cost when budget is null', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    onboardingRepository.findOne.mockResolvedValue({
      contractType: 'monthly',
      housingBudget: null,
      targetStationId: null,
      maxCommuteMinutes: null,
    } as Onboarding);
    stationRepository.findOne.mockResolvedValue(null);
    regionSummaryRepository.find.mockResolvedValue([]);
    regionSnapshotRepository.find.mockResolvedValue([
      createSnapshot({
        regionCode: '1130510100',
        regionName: '수유동',
        sigunguName: '강북구',
        centerLat: '37.6389000',
        centerLng: '127.0255000',
        noiseScore: 60,
        safetyScore: 80,
        convenienceScore: 90,
        trafficScore: 95,
        baseScore: 82,
        rowhouseRent: 500,
      }),
    ]);

    const response = await service.createRecommendation({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      priority_categories: ['traffic', 'convenience', 'safety', 'noise'],
    });

    expect(response.recommendations).toEqual([
      expect.objectContaining({
        region_code: '1130510100',
        housing_cost: { contract_type: 'monthly', value: 500, unit: '만원/월' },
      }),
    ]);
  });

  it('returns and caches only the top five recommendation results', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    onboardingRepository.findOne.mockResolvedValue({
      contractType: 'monthly',
      housingBudget: null,
      targetStationId: null,
      maxCommuteMinutes: null,
    } as Onboarding);
    stationRepository.findOne.mockResolvedValue(null);
    regionSummaryRepository.find.mockResolvedValue([]);
    regionSnapshotRepository.find.mockResolvedValue(
      Array.from({ length: 6 }, (_, index) =>
        createSnapshot({
          regionCode: `1111010${String(index + 1).padStart(3, '0')}`,
          regionName: `테스트동${index + 1}`,
          sigunguName: '종로구',
          centerLat: '37.5000000',
          centerLng: '127.0000000',
          trafficScore: 100 - index,
          convenienceScore: 100 - index,
          safetyScore: 100 - index,
          noiseScore: 100 - index,
          baseScore: 100 - index,
          rowhouseRent: 100,
        }),
      ),
    );

    const response = await service.createRecommendation({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      priority_categories: ['traffic', 'convenience', 'safety', 'noise'],
    });

    expect(response.recommendations).toHaveLength(5);
    expect(response.recommendations.map(({ rank }) => rank)).toEqual([1, 2, 3, 4, 5]);
    expect(recommendationRequestLogRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        resultRegionCodes: [
          '1111010001',
          '1111010002',
          '1111010003',
          '1111010004',
          '1111010005',
        ],
      }),
    );
    expect(recommendationResultCacheRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        resultPayload: expect.objectContaining({
          recommendations: expect.any(Array),
        }),
      }),
    );
    const savedPayload = recommendationResultCacheRepository.save.mock.calls[0][0]
      .resultPayload as { recommendations: unknown[] };
    expect(savedPayload.recommendations).toHaveLength(5);
  });

  it('finds cached recommendation result', async () => {
    const cachedRecommendations = Array.from({ length: 6 }, (_, index) => ({
      rank: index + 1,
      region_code: `1111010${String(index + 1).padStart(3, '0')}`,
    }));
    const payload = {
      request_id: '550e8400-e29b-41d4-a716-446655440001',
      contract_type: 'monthly',
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      persona_type: '가장 영리한 길목을 찾는 여우',
      persona_title: '가장 영리한 길목을 찾는',
      persona_animal: '여우',
      persona_description: '생활 편의시설과 교통 접근성을 빠르게 비교해 최적의 동네를 찾아요.',
      priority_categories: ['traffic'],
      recommendations: cachedRecommendations,
    };
    recommendationResultCacheRepository.findOne.mockResolvedValue({
      resultPayload: payload,
    } as RecommendationResultCache);

    await expect(
      service.findRecommendationResult('550e8400-e29b-41d4-a716-446655440001'),
    ).resolves.toEqual({
      request_id: payload.request_id,
      contract_type: payload.contract_type,
      target_station: null,
      expires_at: null,
      persona_type: payload.persona_type,
      persona_title: payload.persona_title,
      persona_animal: payload.persona_animal,
      persona_description: payload.persona_description,
      priority_categories: payload.priority_categories,
      recommendations: cachedRecommendations.slice(0, 5),
    });
  });

  it('throws RECOMMENDATION_EXPIRED for an expired shared result', async () => {
    recommendationResultCacheRepository.findOne.mockResolvedValue({
      expiresAt: new Date('2026-01-01T00:00:00.000Z'),
      resultPayload: {},
    } as RecommendationResultCache);

    await expect(
      service.findRecommendationResult('550e8400-e29b-41d4-a716-446655440001'),
    ).rejects.toThrow(GoneException);
  });

  it('creates recommendation results from snapshot features when summary data is empty', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    onboardingRepository.findOne.mockResolvedValue({
      contractType: 'monthly',
      housingBudget: 1000,
    } as Onboarding);
    regionSummaryRepository.find.mockResolvedValue([]);
    regionSnapshotRepository.find.mockResolvedValue([
      createSnapshot({
        regionCode: '1111010200',
        regionName: '신교동',
        sigunguName: '종로구',
        centerLat: '37.5788000',
        centerLng: '126.9735000',
        noiseScore: 84.96,
        safetyScore: 59.78,
        convenienceScore: 31.33,
        trafficScore: 90.01,
        baseScore: 56.6,
        featureVersion: '2026.08',
        rowhouseRent: 686.67,
      }),
      createSnapshot({
        regionCode: '1111010400',
        regionName: '효자동',
        sigunguName: '종로구',
        centerLat: '37.5820000',
        centerLng: '126.9719000',
        noiseScore: 70,
        safetyScore: 80,
        convenienceScore: 60,
        trafficScore: 50,
        baseScore: 65,
        featureVersion: '2026.08',
        rowhouseRent: 500,
      }),
    ]);

    const response = await service.createRecommendation({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      priority_categories: ['traffic', 'convenience', 'safety', 'noise'],
    });

    expect(response.recommendations).toEqual([
      expect.objectContaining({
        rank: 1,
        region_code: '1111010200',
        matching_score: 66,
        category_scores: {
          traffic: 90,
          convenience: 31,
          safety: 60,
          noise: 85,
        },
      }),
      expect.objectContaining({
        rank: 2,
        region_code: '1111010400',
      }),
    ]);
    expect(recommendationRequestLogRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        featureVersion: '2026.08',
      }),
    );
  });

  it('filters candidates by monthly housing budget and max commute minutes', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    onboardingRepository.findOne.mockResolvedValue({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      contractType: 'monthly',
      housingBudget: 300,
      targetStationId: 'station_222',
      maxCommuteMinutes: 20,
    } as Onboarding);
    stationRepository.findOne.mockResolvedValue({
      stationId: 'station_222',
      stationName: '강남역',
      lat: '37.5000000',
      lng: '127.0000000',
    } as Station);
    regionSummaryRepository.find.mockResolvedValue([]);
    regionSnapshotRepository.find.mockResolvedValue([
      createSnapshot({
        regionCode: '1111010200',
        regionName: '신교동',
        sigunguName: '종로구',
        centerLat: '37.5000000',
        centerLng: '127.0000000',
        trafficScore: 90,
        convenienceScore: 80,
        safetyScore: 70,
        noiseScore: 60,
        baseScore: 75,
        rowhouseRent: 250,
      }),
      createSnapshot({
        regionCode: '1111010400',
        regionName: '효자동',
        sigunguName: '종로구',
        centerLat: '37.5000000',
        centerLng: '127.0000000',
        trafficScore: 95,
        convenienceScore: 95,
        safetyScore: 95,
        noiseScore: 95,
        baseScore: 95,
        rowhouseRent: 500,
      }),
      createSnapshot({
        regionCode: '1111010500',
        regionName: '창성동',
        sigunguName: '종로구',
        centerLat: '37.7000000',
        centerLng: '127.2000000',
        trafficScore: 100,
        convenienceScore: 100,
        safetyScore: 100,
        noiseScore: 100,
        baseScore: 100,
        rowhouseRent: 200,
      }),
    ]);

    const response = await service.createRecommendation({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      priority_categories: ['traffic', 'convenience', 'safety', 'noise'],
    });

    expect(response.recommendations).toEqual([
      expect.objectContaining({
        region_code: '1111010200',
        housing_cost: { contract_type: 'monthly', value: 250, unit: '만원/월' },
        commute_minutes: 12,
      }),
    ]);
  });

  it('throws a distinct error when no region fits the housing budget', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    onboardingRepository.findOne.mockResolvedValue({
      contractType: 'monthly',
      housingBudget: 10,
      targetStationId: null,
      maxCommuteMinutes: null,
    } as Onboarding);
    stationRepository.findOne.mockResolvedValue(null);
    regionSummaryRepository.find.mockResolvedValue([]);
    regionSnapshotRepository.find.mockResolvedValue([
      createSnapshot({
        regionCode: '1111010200',
        regionName: '신교동',
        sigunguName: '종로구',
        centerLat: '37.5000000',
        centerLng: '127.0000000',
        trafficScore: 90,
        convenienceScore: 80,
        safetyScore: 70,
        noiseScore: 60,
        baseScore: 75,
        rowhouseRent: 100,
      }),
    ]);

    const error = await service
      .createRecommendation({
        session_id: '550e8400-e29b-41d4-a716-446655440000',
        priority_categories: ['traffic', 'convenience', 'safety', 'noise'],
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toEqual({
      error: {
        code: 'NO_REGION_WITHIN_HOUSING_BUDGET',
        message: '설정한 주거비 예산에 맞는 지역이 없습니다.',
      },
    });
  });

  it('throws a distinct error when no region fits the maximum commute time', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    onboardingRepository.findOne.mockResolvedValue({
      contractType: 'monthly',
      housingBudget: 1000,
      targetStationId: 'station_222',
      maxCommuteMinutes: 5,
    } as Onboarding);
    stationRepository.findOne.mockResolvedValue({
      stationId: 'station_222',
      stationName: '강남역',
      lat: '37.5000000',
      lng: '127.0000000',
    } as Station);
    regionSummaryRepository.find.mockResolvedValue([]);
    regionSnapshotRepository.find.mockResolvedValue([
      createSnapshot({
        regionCode: '1111010200',
        regionName: '신교동',
        sigunguName: '종로구',
        centerLat: '37.5000000',
        centerLng: '127.0000000',
        trafficScore: 90,
        convenienceScore: 80,
        safetyScore: 70,
        noiseScore: 60,
        baseScore: 75,
        rowhouseRent: 100,
      }),
    ]);

    const error = await service
      .createRecommendation({
        session_id: '550e8400-e29b-41d4-a716-446655440000',
        priority_categories: ['traffic', 'convenience', 'safety', 'noise'],
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toEqual({
      error: {
        code: 'NO_REGION_WITHIN_COMMUTE_TIME',
        message: '설정한 최대 소요시간에 맞는 지역이 없습니다.',
      },
    });
  });

  it('throws SESSION_NOT_FOUND when session does not exist', async () => {
    sessionRepository.exists.mockResolvedValue(false);

    await expect(
      service.createRecommendation({
        session_id: '550e8400-e29b-41d4-a716-446655440000',
        priority_categories: ['traffic'],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws RECOMMENDATION_FAILED when there are no recommendable regions', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    onboardingRepository.findOne.mockResolvedValue({
      contractType: 'monthly',
      housingBudget: 1000,
    } as Onboarding);
    regionSummaryRepository.find.mockResolvedValue([]);

    await expect(
      service.createRecommendation({
        session_id: '550e8400-e29b-41d4-a716-446655440000',
        priority_categories: ['traffic'],
      }),
    ).rejects.toThrow(InternalServerErrorException);
  });
});

function createSnapshot(options: {
  regionCode: string;
  regionName: string;
  sigunguName: string;
  centerLat: string;
  centerLng: string;
  trafficScore: number;
  convenienceScore: number;
  safetyScore: number;
  noiseScore: number;
  baseScore: number;
  featureVersion?: string;
  rowhouseRent?: number | null;
  officetelRent?: number | null;
  apartmentRent?: number | null;
}): RegionSnapshot {
  return {
    regionCode: options.regionCode,
    featureSnapshot: {
      region_code: options.regionCode,
      region_name: options.regionName,
      data_version: options.featureVersion ?? '2026.08',
      noise_score: options.noiseScore,
      safety_score: options.safetyScore,
      convenience_score: options.convenienceScore,
      traffic_score: options.trafficScore,
      base_score: options.baseScore,
    },
    housingSnapshot: {
      housing: {
        rowhouse: {
          count: options.rowhouseRent === null || options.rowhouseRent === undefined ? 0 : 1,
          value: options.rowhouseRent ?? null,
        },
        officetel: {
          count: options.officetelRent === null || options.officetelRent === undefined ? 0 : 1,
          value: options.officetelRent ?? null,
        },
        apartment: {
          count: options.apartmentRent === null || options.apartmentRent === undefined ? 0 : 1,
          value: options.apartmentRent ?? null,
        },
      },
    },
    region: {
      regionCode: options.regionCode,
      regionName: options.regionName,
      sigunguName: options.sigunguName,
      sidoCode: '11',
      centerLat: options.centerLat,
      centerLng: options.centerLng,
    } as Region,
  } as RegionSnapshot;
}
