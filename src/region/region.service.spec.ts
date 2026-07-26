import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Session } from '../sessions/entities/session.entity';
import { Station } from '../stations/entities/station.entity';
import { RegionMapping } from './entities/region-mapping.entity';
import { SearchKeywordLog } from './entities/search-keyword-log.entity';
import { StationRegionMapping } from './entities/station-region-mapping.entity';
import { Region } from './entities/region.entity';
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
  let regionRepository: jest.Mocked<Pick<Repository<Region>, 'createQueryBuilder' | 'find'>>;
  let regionMappingRepository: jest.Mocked<Pick<Repository<RegionMapping>, 'find'>>;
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
    };
    regionMappingRepository = {
      find: jest.fn(),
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
