import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Session } from '../sessions/entities/session.entity';
import { Station } from '../stations/entities/station.entity';
import { RegionMapping } from './entities/region-mapping.entity';
import { RegionSearchClickLog } from './entities/region-search-click-log.entity';
import { SearchKeywordLog } from './entities/search-keyword-log.entity';
import { StationRegionMapping } from './entities/station-region-mapping.entity';
import { Region } from './entities/region.entity';
import { RegionSnapshot } from './entities/region-snapshot.entity';
import { RegionSummary } from './entities/region-summary.entity';
import { RegionService } from './region.service';

type MockQueryBuilder = {
  innerJoin: jest.Mock;
  leftJoin: jest.Mock;
  select: jest.Mock;
  addSelect: jest.Mock;
  where: jest.Mock;
  andWhere: jest.Mock;
  groupBy: jest.Mock;
  addGroupBy: jest.Mock;
  orderBy: jest.Mock;
  addOrderBy: jest.Mock;
  offset: jest.Mock;
  limit: jest.Mock;
  getCount: jest.Mock;
  getRawMany: jest.Mock;
};

describe('RegionService', () => {
  let service: RegionService;
  let regionRepository: jest.Mocked<
    Pick<Repository<Region>, 'createQueryBuilder' | 'find' | 'findOne'>
  >;
  let regionMappingRepository: jest.Mocked<Pick<Repository<RegionMapping>, 'find'>>;
  let regionSummaryRepository: jest.Mocked<Pick<Repository<RegionSummary>, 'findOne' | 'find'>>;
  let regionSnapshotRepository: jest.Mocked<Pick<Repository<RegionSnapshot>, 'findOne' | 'find'>>;
  let searchKeywordLogRepository: jest.Mocked<
    Pick<Repository<SearchKeywordLog>, 'save' | 'find' | 'delete'>
  >;
  let regionSearchClickLogRepository: jest.Mocked<
    Pick<Repository<RegionSearchClickLog>, 'save' | 'createQueryBuilder'>
  >;
  let stationRegionMappingRepository: jest.Mocked<Pick<Repository<StationRegionMapping>, 'find'>>;
  let sessionRepository: jest.Mocked<Pick<Repository<Session>, 'exists'>>;
  let onboardingRepository: jest.Mocked<Pick<Repository<Onboarding>, 'findOne'>>;
  let stationRepository: jest.Mocked<Pick<Repository<Station>, 'find' | 'findOne'>>;
  let queryBuilder: MockQueryBuilder;

  beforeEach(() => {
    queryBuilder = {
      innerJoin: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      addGroupBy: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      offset: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      getCount: jest.fn(),
      getRawMany: jest.fn(),
    };
    regionRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
      find: jest.fn(),
      findOne: jest.fn(),
    };
    regionMappingRepository = {
      find: jest.fn(),
    };
    regionSummaryRepository = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
    };
    regionSnapshotRepository = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
    };
    searchKeywordLogRepository = {
      save: jest.fn(),
      find: jest.fn(),
      delete: jest.fn(),
    };
    regionSearchClickLogRepository = {
      save: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
    };
    stationRegionMappingRepository = {
      find: jest.fn(),
    };
    sessionRepository = {
      exists: jest.fn(),
    };
    onboardingRepository = {
      findOne: jest.fn(),
    };
    stationRepository = {
      find: jest.fn(),
      findOne: jest.fn(),
    };
    stationRepository.find.mockResolvedValue([]);

    service = new RegionService(
      regionRepository as unknown as Repository<Region>,
      regionMappingRepository as unknown as Repository<RegionMapping>,
      regionSummaryRepository as unknown as Repository<RegionSummary>,
      regionSnapshotRepository as unknown as Repository<RegionSnapshot>,
      searchKeywordLogRepository as unknown as Repository<SearchKeywordLog>,
      regionSearchClickLogRepository as unknown as Repository<RegionSearchClickLog>,
      stationRegionMappingRepository as unknown as Repository<StationRegionMapping>,
      sessionRepository as unknown as Repository<Session>,
      onboardingRepository as unknown as Repository<Onboarding>,
      stationRepository as unknown as Repository<Station>,
    );
  });

  it('finds regions with mapping and center coordinates', async () => {
    queryBuilder.getRawMany.mockResolvedValue([
      {
        region_code: '1130510100',
        region_name: '수유동',
        sigungu_code: '11305',
        sigungu_name: '강북구',
        admin_code: '1130561000',
        admin_name: '수유1동',
        center_lat: '37.6389000',
        center_lng: '127.0255000',
      },
    ]);

    await expect(
      service.findRegions({
        sigungu_code: '11305',
        keyword: '수유',
      }),
    ).resolves.toEqual({
      regions: [
        {
          region_code: '1130510100',
          region_name: '수유동',
          sigungu_code: '11305',
          sigungu_name: '강북구',
          admin_code: '1130561000',
          admin_name: '수유1동',
          center_lat: 37.6389,
          center_lng: 127.0255,
        },
      ],
    });

    expect(queryBuilder.where).toHaveBeenCalledWith('region.sido_code = :sidoCode', {
      sidoCode: '11',
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('region.sigungu_code = :sigunguCode', {
      sigunguCode: '11305',
    });
  });

  it('finds region detail with summary scores and nearby stations', async () => {
    delete process.env.AI_SERVER_BASE_URL;
    regionRepository.findOne.mockResolvedValue({
      regionCode: '1130510100',
      regionName: '수유동',
      sidoCode: '11',
      sidoName: '서울특별시',
      sigunguCode: '11305',
      sigunguName: '강북구',
      centerLat: '37.6389000',
      centerLng: '127.0255000',
    } as Region);
    regionSummaryRepository.findOne.mockResolvedValue({
      summary: '교통 접근성이 우수한 지역',
      noiseScore: 65.2,
      safetyScore: 74.1,
      convenienceScore: 81.3,
      trafficScore: 91.8,
      baseScore: 77.2,
      featureVersion: '2026.06',
    } as RegionSummary);
    regionSummaryRepository.find.mockResolvedValue(
      [87, 86, 85, 84, 83, 82, 81, 77.2, 70, 69].map(
        (baseScore) => ({ baseScore }) as RegionSummary,
      ),
    );
    stationRegionMappingRepository.find.mockResolvedValue([
      {
        station: {
          stationId: 'station_001',
          stationName: '수유역',
          lines: ['4'],
          lat: '37.6387000',
          lng: '127.0256000',
        },
      } as StationRegionMapping,
    ]);

    await expect(service.findRegionDetail('1130510100')).resolves.toEqual({
      region_code: '1130510100',
      region_name: '수유동',
      sido_code: '11',
      sido_name: '서울특별시',
      sigungu_code: '11305',
      sigungu_name: '강북구',
      center_lat: 37.6389,
      center_lng: 127.0255,
      data_version: '2026.06',
      score: 77,
      rank_percentile: { top_percent: 80, percentile_label: 'bottom', display_percent: 30 },
      housing_cost: { contract_type: 'monthly', value: null, unit: '만원/월' },
      commute: {
        target_station_id: null,
        target_station_name: null,
        minutes: null,
      },
      summary: {
        short_summary: '교통 접근성이 우수한 지역',
        summary_text: '교통 접근성이 우수한 지역',
      },
      scores: {
        noise: 65,
        safety: 74,
        convenience: 81,
        traffic: 92,
        base_score: 77,
      },
      top_features: ['traffic', 'convenience'],
      housing_cost_by_housing_type: [
        {
          housing_type: 'villa',
          average_value: null,
          seoul_average_value: null,
        },
        {
          housing_type: 'officetel',
          average_value: null,
          seoul_average_value: null,
        },
        {
          housing_type: 'apartment',
          average_value: null,
          seoul_average_value: null,
        },
      ],
      nearby_stations: [
        {
          station_id: 'station_001',
          station_name: '수유역',
          lines: ['4'],
          distance_km: 0,
        },
      ],
      similar_regions: {
        score: [],
        housing_cost: [],
        traffic: [],
      },
    });
  });

  it('finds region detail with personalized commute when session id is provided', async () => {
    delete process.env.AI_SERVER_BASE_URL;
    sessionRepository.exists.mockResolvedValue(true);
    regionRepository.findOne.mockResolvedValue({
      regionCode: '1130510100',
      regionName: '수유동',
      sidoCode: '11',
      sidoName: '서울특별시',
      sigunguCode: '11305',
      sigunguName: '강북구',
      centerLat: '37.6389000',
      centerLng: '127.0255000',
    } as Region);
    regionSummaryRepository.findOne.mockResolvedValue({
      summary: '교통 접근성이 우수한 지역',
      noiseScore: 0.652,
      safetyScore: 0.741,
      convenienceScore: 0.813,
      trafficScore: 0.918,
      baseScore: 0.772,
      featureVersion: '2026.06',
    } as RegionSummary);
    stationRegionMappingRepository.find.mockResolvedValue([]);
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

    await expect(
      service.findRegionDetail('1130510100', '550e8400-e29b-41d4-a716-446655440000'),
    ).resolves.toMatchObject({
      commute: {
        target_station_id: 'station_222',
        target_station_name: '강남역',
        minutes: 12,
      },
      scores: {
        traffic: 92,
        base_score: 77,
      },
    });
    expect(sessionRepository.exists).toHaveBeenCalledWith({
      where: { sessionId: '550e8400-e29b-41d4-a716-446655440000' },
    });
  });

  it('rejects a contract type conflicting with onboarding', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    onboardingRepository.findOne.mockResolvedValue({ contractType: 'jeonse' } as Onboarding);
    await expect(
      service.findRegionDetail('1130510100', '550e8400-e29b-41d4-a716-446655440000', 'monthly'),
    ).rejects.toMatchObject({ response: { error: { code: 'CONTRACT_TYPE_MISMATCH' } } });
  });

  it('uses Gangnam station as commute fallback when onboarding target station is null', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    regionRepository.findOne.mockResolvedValue({
      regionCode: '1130510100',
      regionName: '수유동',
      sidoCode: '11',
      sidoName: '서울특별시',
      sigunguCode: '11305',
      sigunguName: '강북구',
      centerLat: '37.6389000',
      centerLng: '127.0255000',
    } as Region);
    regionSummaryRepository.findOne.mockResolvedValue({
      trafficScore: 0.918,
      baseScore: 0.772,
      featureVersion: '2026.06',
    } as RegionSummary);
    stationRegionMappingRepository.find.mockResolvedValue([]);
    onboardingRepository.findOne.mockResolvedValue({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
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

    await expect(
      service.findRegionDetail('1130510100', '550e8400-e29b-41d4-a716-446655440000'),
    ).resolves.toMatchObject({
      commute: {
        target_station_id: 'station_222',
        target_station_name: '강남역',
        minutes: 12,
      },
    });
    expect(stationRepository.findOne).toHaveBeenCalledWith({
      where: { stationName: '강남역' },
    });
  });

  it('finds region detail from snapshot data', async () => {
    regionRepository.findOne
      .mockResolvedValueOnce({
        regionCode: '1111010200',
        regionName: '신교동',
        sidoCode: '11',
        sidoName: '서울특별시',
        sigunguCode: '11110',
        sigunguName: '종로구',
        centerLat: '37.5788000',
        centerLng: '126.9735000',
      } as Region)
      .mockResolvedValueOnce({
        regionCode: '1111010400',
        regionName: '효자동',
        sidoCode: '11',
        sidoName: '서울특별시',
        sigunguCode: '11110',
        sigunguName: '종로구',
        centerLat: '37.5820000',
        centerLng: '126.9719000',
      } as Region);
    regionSummaryRepository.findOne
      .mockResolvedValueOnce({
        summary: 'AI 점수 연동 지역',
        noiseScore: 0,
        safetyScore: 0,
        convenienceScore: 0,
        trafficScore: 0,
        baseScore: 0,
        featureVersion: 'fallback',
      } as RegionSummary)
      .mockResolvedValueOnce({
        noiseScore: 0.7,
        safetyScore: 0.8,
        convenienceScore: 0.6,
        trafficScore: 0.9,
        baseScore: 0.85,
      } as RegionSummary);
    regionSnapshotRepository.findOne
      .mockResolvedValueOnce({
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
      } as RegionSnapshot)
      .mockResolvedValueOnce({
        recommendationSnapshot: {
          region_code: '1111010200',
          region_name: '신교동',
          feature_version: '2026.08',
          recommendations: {
            score: [
              {
                region_code: '1111010400',
                region_name: '효자동',
                sigungu_code: '11110',
                sigungu_name: '종로구',
                rank: 1,
                base_score: 85,
                comparison_value: null,
                difference: null,
              },
            ],
            housing: [],
            commute_bus: [],
            traffic: [
              {
                region_code: '1111010400',
                region_name: 'traffic recommendation',
                sigungu_code: '11110',
                rank: 1,
                base_score: 85,
                comparison_value: 72,
                difference: 3,
              },
            ],
          },
        },
      } as RegionSnapshot)
      .mockResolvedValueOnce({
        housingSnapshot: {
          region_code: '1111010200',
          region_name: '신교동',
          data_period_start: '2024-08',
          data_period_end: '2025-07',
          housing: {
            officetel: {
              count: 0,
              value: null,
            },
            rowhouse: {
              count: 3,
              value: 686.67,
            },
            apartment: {
              count: 0,
              value: null,
            },
          },
          seoul_average: {
            officetel: 470.93,
            rowhouse: 644.97,
            apartment: 1791.25,
          },
        },
      } as RegionSnapshot)
      .mockResolvedValueOnce(null);
    stationRegionMappingRepository.find.mockResolvedValue([]);

    await expect(service.findRegionDetail('1111010200')).resolves.toMatchObject({
      data_version: '2026.08',
      score: 57,
      housing_cost: { contract_type: 'monthly', value: 686.67, unit: '만원/월' },
      scores: {
        noise: 85,
        safety: 60,
        convenience: 31,
        traffic: 90,
        base_score: 57,
      },
      housing_cost_by_housing_type: [
        {
          housing_type: 'villa',
          average_value: 686.67,
          seoul_average_value: 644.97,
        },
        {
          housing_type: 'officetel',
          average_value: null,
          seoul_average_value: 470.93,
        },
        {
          housing_type: 'apartment',
          average_value: null,
          seoul_average_value: 1791.25,
        },
      ],
      similar_regions: {
        score: [
          {
            region_code: '1111010400',
            region_name: '효자동',
            sigungu_name: '종로구',
            score: 85,
            scores: {
              traffic: 90,
              convenience: 60,
              safety: 80,
              noise: 70,
            },
          },
        ],
        traffic: [{ region_code: '1111010400', region_name: 'traffic recommendation' }],
      },
    });
    expect(regionSnapshotRepository.findOne).toHaveBeenCalled();
  });

  it('finds region analysis with summary fallback', async () => {
    delete process.env.AI_SERVER_BASE_URL;
    regionRepository.findOne.mockResolvedValue({
      regionCode: '1130510100',
      regionName: '수유동',
      sidoCode: '11',
      sidoName: '서울특별시',
      sigunguCode: '11305',
      sigunguName: '강북구',
    } as Region);
    regionSummaryRepository.findOne.mockResolvedValue({
      noiseScore: 0.7,
      featureVersion: '2026.06',
    } as RegionSummary);

    await expect(
      service.findRegionAnalysis('1130510100', {
        category: 'noise',
      }),
    ).resolves.toEqual({
      region_code: '1130510100',
      region_name: '수유동',
      sido_code: '11',
      sido_name: '서울특별시',
      sigungu_code: '11305',
      sigungu_name: '강북구',
      category: 'noise',
      data_version: '2026.06',
      score: 70,
      percentile: null,
      comparison: {
        region_average: 70,
        sigungu_average: null,
        sido_average: null,
      },
      metrics: [],
      summary: {
        description: '수유동의 소음 점수는 70점입니다.',
        mentioned_metrics: [],
      },
      housing_cost: null,
      housing_cost_by_housing_type: [],
      demographics: null,
    });
  });

  it('keeps AI percentile display values including top 1 and bottom 11', async () => {
    regionRepository.findOne.mockResolvedValue({
      regionCode: '1130510100',
      regionName: '수유동',
      sidoCode: '11',
      sidoName: '서울특별시',
      sigunguCode: '11305',
      sigunguName: '강북구',
    } as Region);
    regionSummaryRepository.findOne.mockResolvedValue(null);
    regionSnapshotRepository.findOne.mockResolvedValue({
      analysisSnapshot: {
        noise: {
          region_code: '1130510100',
          region_name: '수유동',
          category: 'noise',
          score: 72,
          percentile: { direction: 'bottom', percent: 11 },
          metrics: [
            {
              name: '소음진동민원 발생 수',
              value: 1,
              percentile: { direction: 'top', percent: 1 },
            },
          ],
        },
      },
    } as RegionSnapshot);

    const result = await service.findRegionAnalysis('1130510100', { category: 'noise' });

    expect(result.percentile).toEqual({
      top_percent: 89,
      percentile_label: 'bottom',
      display_percent: 11,
    });
    expect(result.metrics[0].percentile).toEqual({
      top_percent: 1,
      percentile_label: 'top',
      display_percent: 1,
    });
  });

  it('finds demographic analysis', async () => {
    delete process.env.AI_SERVER_BASE_URL;
    regionRepository.findOne.mockResolvedValue({
      regionCode: '1130510100',
      regionName: '수유동',
      sidoCode: '11',
      sidoName: '서울특별시',
      sigunguCode: '11305',
      sigunguName: '강북구',
    } as Region);
    regionSummaryRepository.findOne.mockResolvedValue(null);

    await expect(
      service.findRegionAnalysis('1130510100', {
        category: 'demographics',
      }),
    ).resolves.toMatchObject({
      category: 'demographics',
      score: null,
      housing_cost_by_housing_type: [],
      demographics: {
        age_groups: [],
        foreign_resident_ratio: null,
        single_household_ratio: null,
      },
    });
  });

  it('keeps jeonse values below one eok unchanged and preserves v3 percentile', async () => {
    regionRepository.findOne.mockResolvedValue({
      regionCode: '1130510100',
      regionName: '수유동',
      sidoCode: '11',
      sigunguCode: '11305',
    } as Region);
    regionSummaryRepository.findOne.mockResolvedValue(null);
    regionSnapshotRepository.findOne.mockResolvedValue({
      analysisSnapshot: {
        housing: {
          jeonse: {
            region_code: '1130510100',
            region_name: '수유동',
            category: 'housing',
            comparison: { region_average: 0.8, sigungu_average: 1.2, sido_average: 2.3 },
            housing_cost_by_housing_type: [
              { housing_type: 'villa', average_value: 0.8, seoul_average_value: 2.3 },
            ],
            summary: {
              description: '전세 부담이 낮습니다.',
              mentioned_metrics: ['housing_jeonse_deposit'],
            },
          },
          monthly: null,
        },
        traffic: {
          region_code: '1130510100',
          region_name: '수유동',
          category: 'traffic',
          percentile: { top_percent: 88.87, percentile_label: 'bottom', display_percent: 11 },
          metrics: [
            {
              metric_key: 'subway_accessibility_score',
              display_name: '지하철 접근성',
              unit: '점',
              display_value: 88.4,
              top_percent: 4.28,
              percentile_label: 'top',
              display_percent: 4,
            },
          ],
        },
      },
    } as RegionSnapshot);
    const housing = await service.findRegionAnalysis('1130510100', {
      category: 'housing',
      contract_type: 'jeonse',
    });
    expect(housing.housing_cost).toEqual({ contract_type: 'jeonse', value: 0.8, unit: '억원' });
    expect(housing.comparison.region_average).toBe(0.8);
    const traffic = await service.findRegionAnalysis('1130510100', { category: 'traffic' });
    expect(traffic.percentile).toEqual({
      top_percent: 88.87,
      percentile_label: 'bottom',
      display_percent: 11,
    });
    expect(traffic.metrics[0]).toMatchObject({
      metric_key: 'subway_accessibility_score',
      top_percent: 4.28,
      display_percent: 4,
    });
  });

  it('searches regions with pagination and summary', async () => {
    queryBuilder.getRawMany.mockResolvedValue([
      {
        region_code: '1130510100',
        region_name: '수유동',
        sigungu_name: '강북구',
        center_lat: '37.6389000',
        center_lng: '127.0255000',
        short_summary: '교통 접근성이 우수한 지역',
      },
    ]);

    await expect(
      service.searchRegions({
        keyword: '수유',
        page: 1,
        size: 10,
      }),
    ).resolves.toEqual({
      keyword: '수유',
      contract_type: 'monthly',
      total_count: 1,
      sort: 'relevance',
      regions: [
        {
          region_code: '1130510100',
          region_name: '수유동',
          sigungu_name: '강북구',
          short_summary: '교통 접근성이 우수한 지역',
          center_lat: 37.6389,
          center_lng: 127.0255,
          housing_cost: { contract_type: 'monthly', value: null, unit: '만원/월' },
          distance_km: null,
          target_station_distance_km: null,
          matched_stations: [],
        },
      ],
      page: 1,
      size: 10,
    });
  });

  it('throws INVALID_KEYWORD when searching regions without keyword', async () => {
    await expect(
      service.searchRegions({
        keyword: '   ',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('searches regions by subway line keyword', async () => {
    stationRepository.find.mockResolvedValue([
      {
        stationId: 'station_222',
        stationName: '역삼역',
        lines: ['2'],
      } as Station,
    ]);
    stationRegionMappingRepository.find.mockResolvedValue([
      {
        stationId: 'station_222',
        regionCode: '1168010100',
      } as StationRegionMapping,
    ]);
    queryBuilder.getRawMany.mockResolvedValue([
      {
        region_code: '1168010100',
        region_name: '역삼동',
        sigungu_name: '강남구',
        center_lat: '37.5001234',
        center_lng: '127.0364567',
        short_summary: '교통 접근성이 우수한 지역',
      },
    ]);

    await expect(service.searchRegions({ keyword: '2호선' })).resolves.toMatchObject({
      keyword: '2호선',
      total_count: 1,
      regions: [
        {
          region_code: '1168010100',
          matched_stations: [
            {
              station_id: 'station_222',
              station_name: '역삼역',
              lines: ['2'],
            },
          ],
        },
      ],
    });
  });

  it('saves and finds recent region searches', async () => {
    const createdAt = new Date('2026-07-25T12:00:00.000Z');
    sessionRepository.exists.mockResolvedValue(true);
    searchKeywordLogRepository.find.mockResolvedValue([
      {
        keyword: '2호선',
        createdAt,
      } as SearchKeywordLog,
    ]);

    await expect(
      service.saveRecentRegionSearch({
        session_id: '550e8400-e29b-41d4-a716-446655440000',
        keyword: '2호선',
      }),
    ).resolves.toEqual({
      message: '최근 검색어가 저장되었습니다.',
    });
    await expect(
      service.findRecentRegionSearches({
        session_id: '550e8400-e29b-41d4-a716-446655440000',
      }),
    ).resolves.toEqual({
      recent_keywords: [
        {
          keyword: '2호선',
          searched_at: '2026-07-25T12:00:00.000Z',
        },
      ],
    });
  });

  it('saves clicked region search result', async () => {
    regionRepository.findOne.mockResolvedValue({
      regionCode: '1130510100',
      sidoCode: '11',
    } as Region);
    sessionRepository.exists.mockResolvedValue(true);
    regionSearchClickLogRepository.save.mockResolvedValue({} as RegionSearchClickLog);

    await expect(
      service.saveRegionSearchClick({
        session_id: '550e8400-e29b-41d4-a716-446655440000',
        keyword: '2호선',
        region_code: '1130510100',
      }),
    ).resolves.toEqual({
      message: '지역 검색 클릭 로그가 저장되었습니다.',
    });
    expect(regionSearchClickLogRepository.save).toHaveBeenCalledWith({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      keyword: '2호선',
      regionCode: '1130510100',
    });
  });

  it('finds trending regions from clicked region logs', async () => {
    queryBuilder.getRawMany.mockResolvedValue([
      {
        region_code: '1174010700',
        region_name: '명일동',
        sigungu_code: '11740',
        sigungu_name: '강동구',
        center_lat: '37.5501000',
        center_lng: '127.1276000',
        search_count: '12',
      },
      {
        region_code: '1130510100',
        region_name: '수유동',
        sigungu_code: '11305',
        sigungu_name: '강북구',
        center_lat: null,
        center_lng: null,
        search_count: '8',
      },
    ]);

    const response = await service.findTrendingRegions({
      period: 'weekly',
      lat: 37.5665,
      lng: 126.978,
    });

    expect(typeof response.regions[0].distance_km).toBe('number');
    expect(response).toEqual({
      period: 'weekly',
      size: 10,
      regions: [
        {
          rank: 1,
          region_code: '1174010700',
          region_name: '명일동',
          sigungu_code: '11740',
          sigungu_name: '강동구',
          search_count: 12,
          distance_km: response.regions[0].distance_km,
        },
        {
          rank: 2,
          region_code: '1130510100',
          region_name: '수유동',
          sigungu_code: '11305',
          sigungu_name: '강북구',
          search_count: 8,
          distance_km: null,
        },
      ],
    });
  });
});
