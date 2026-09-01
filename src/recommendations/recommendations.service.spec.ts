import { InternalServerErrorException, NotFoundException } from '@nestjs/common';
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

    const response = await service.createRecommendation({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      priority_categories: ['traffic', 'convenience', 'safety', 'noise'],
    });

    expect(response.request_id).toEqual(expect.any(String));
    expect(response).toMatchObject({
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
        modelVersion: 'be-priority-v1',
      }),
    );
    expect(recommendationResultCacheRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        cacheKey: response.request_id,
        regionCode: '1130510100',
        featureVersion: '2026.06',
        modelVersion: 'be-priority-v1',
      }),
    );
  });

  it('finds cached recommendation result', async () => {
    const payload = {
      request_id: '550e8400-e29b-41d4-a716-446655440001',
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      persona_type: '가장 영리한 길목을 찾는 여우',
      persona_title: '가장 영리한 길목을 찾는',
      persona_animal: '여우',
      persona_description: '생활 편의시설과 교통 접근성을 빠르게 비교해 최적의 동네를 찾아요.',
      priority_categories: ['traffic'],
      recommendations: [],
    };
    recommendationResultCacheRepository.findOne.mockResolvedValue({
      resultPayload: payload,
    } as RecommendationResultCache);

    await expect(
      service.findRecommendationResult('550e8400-e29b-41d4-a716-446655440001'),
    ).resolves.toEqual(payload);
  });

  it('creates recommendation results from snapshot features when summary data is empty', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    onboardingRepository.findOne.mockResolvedValue(null);
    regionSummaryRepository.find.mockResolvedValue([]);
    regionRepository.find.mockResolvedValue([
      {
        regionCode: '1111010200',
        regionName: '신교동',
        sigunguName: '종로구',
        sidoCode: '11',
        centerLat: '37.5788000',
        centerLng: '126.9735000',
      } as Region,
      {
        regionCode: '1111010400',
        regionName: '효자동',
        sigunguName: '종로구',
        sidoCode: '11',
        centerLat: '37.5820000',
        centerLng: '126.9719000',
      } as Region,
    ]);
    regionSnapshotRepository.find.mockResolvedValue([
      {
        regionCode: '1111010200',
        featureSnapshot: {
          region_code: '1111010200',
          region_name: '신교동',
          data_version: '2026.08',
          noise_score: 84.96,
          safety_score: 59.78,
          convenience_score: 31.33,
          traffic_score: 90.01,
          base_score: 56.6,
        },
      } as RegionSnapshot,
      {
        regionCode: '1111010400',
        featureSnapshot: {
          region_code: '1111010400',
          region_name: '효자동',
          data_version: '2026.08',
          noise_score: 70,
          safety_score: 80,
          convenience_score: 60,
          traffic_score: 50,
          base_score: 65,
        },
      } as RegionSnapshot,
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
    onboardingRepository.findOne.mockResolvedValue(null);
    regionSummaryRepository.find.mockResolvedValue([]);

    await expect(
      service.createRecommendation({
        session_id: '550e8400-e29b-41d4-a716-446655440000',
        priority_categories: ['traffic'],
      }),
    ).rejects.toThrow(InternalServerErrorException);
  });
});
