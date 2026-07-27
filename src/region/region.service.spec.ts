import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Session } from '../sessions/entities/session.entity';
import { Station } from '../stations/entities/station.entity';
import { RegionMapping } from './entities/region-mapping.entity';
import { SearchKeywordLog } from './entities/search-keyword-log.entity';
import { StationRegionMapping } from './entities/station-region-mapping.entity';
import { Region } from './entities/region.entity';
import { RegionSummary } from './entities/region-summary.entity';
import { RegionService } from './region.service';

type MockQueryBuilder = {
  leftJoin: jest.Mock;
  select: jest.Mock;
  where: jest.Mock;
  andWhere: jest.Mock;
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
  let regionSummaryRepository: jest.Mocked<Pick<Repository<RegionSummary>, 'findOne'>>;
  let searchKeywordLogRepository: jest.Mocked<
    Pick<Repository<SearchKeywordLog>, 'save' | 'find' | 'delete'>
  >;
  let stationRegionMappingRepository: jest.Mocked<Pick<Repository<StationRegionMapping>, 'find'>>;
  let sessionRepository: jest.Mocked<Pick<Repository<Session>, 'exists'>>;
  let onboardingRepository: jest.Mocked<Pick<Repository<Onboarding>, 'findOne'>>;
  let stationRepository: jest.Mocked<Pick<Repository<Station>, 'find' | 'findOne'>>;
  let queryBuilder: MockQueryBuilder;

  beforeEach(() => {
    queryBuilder = {
      leftJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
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
    };
    searchKeywordLogRepository = {
      save: jest.fn(),
      find: jest.fn(),
      delete: jest.fn(),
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
      searchKeywordLogRepository as unknown as Repository<SearchKeywordLog>,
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
      housingScore: 82.5,
      noiseScore: 65.2,
      safetyScore: 74.1,
      convenienceScore: 81.3,
      trafficScore: 91.8,
      populationScore: 68.4,
      baseScore: 77.2,
      featureVersion: '2026.06',
    } as RegionSummary);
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
      rank_percentile: null,
      average_monthly_rent: null,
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
        housing: 83,
        noise: 65,
        safety: 74,
        convenience: 81,
        education: 0,
        traffic: 92,
        base_score: 77,
      },
      top_features: ['traffic', 'housing'],
      rent_by_housing_type: [
        {
          housing_type: 'villa',
          average_monthly_rent: null,
          seoul_average_monthly_rent: null,
        },
        {
          housing_type: 'officetel',
          average_monthly_rent: null,
          seoul_average_monthly_rent: null,
        },
        {
          housing_type: 'apartment',
          average_monthly_rent: null,
          seoul_average_monthly_rent: null,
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
        rent: [],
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
      housingScore: 0.825,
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
        housing: 83,
        traffic: 92,
        base_score: 77,
      },
    });
    expect(sessionRepository.exists).toHaveBeenCalledWith({
      where: { sessionId: '550e8400-e29b-41d4-a716-446655440000' },
    });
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
      },
      rent_by_housing_type: [],
      demographics: null,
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
      rent_by_housing_type: [],
      demographics: {
        age_groups: [],
        foreign_resident_ratio: null,
        single_household_ratio: null,
      },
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
        housing_score: '80',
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
          average_monthly_rent: null,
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
        housing_score: '75',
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
});
