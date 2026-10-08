import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { RegionSummary } from '../region/entities/region-summary.entity';
import { StationRegionMapping } from '../region/entities/station-region-mapping.entity';
import { Session } from '../sessions/entities/session.entity';
import { Station } from '../stations/entities/station.entity';
import { RankingsService } from './rankings.service';
import { RegionSnapshot } from '../region/entities/region-snapshot.entity';

type QueryBuilderMock = Pick<
  SelectQueryBuilder<RegionSummary>,
  'innerJoin' | 'select' | 'addSelect' | 'where' | 'andWhere' | 'getRawMany'
>;

describe('RankingsService', () => {
  let service: RankingsService;
  let queryBuilder: jest.Mocked<QueryBuilderMock>;
  let regionSummaryRepository: jest.Mocked<Pick<Repository<RegionSummary>, 'createQueryBuilder'>>;
  let sessionRepository: jest.Mocked<Pick<Repository<Session>, 'exists'>>;
  let onboardingRepository: jest.Mocked<Pick<Repository<Onboarding>, 'findOne'>>;
  let stationRepository: jest.Mocked<Pick<Repository<Station>, 'findOne'>>;
  let stationRegionMappingRepository: jest.Mocked<Pick<Repository<StationRegionMapping>, 'find'>>;

  beforeEach(() => {
    queryBuilder = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getRawMany: jest.fn(),
    };
    regionSummaryRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
    };
    sessionRepository = {
      exists: jest.fn(),
    };
    onboardingRepository = {
      findOne: jest.fn(),
    };
    stationRepository = {
      findOne: jest.fn(),
    };
    stationRegionMappingRepository = {
      find: jest.fn(),
    };

    service = new RankingsService(
      regionSummaryRepository as unknown as Repository<RegionSummary>,
      sessionRepository as unknown as Repository<Session>,
      onboardingRepository as unknown as Repository<Onboarding>,
      stationRepository as unknown as Repository<Station>,
      stationRegionMappingRepository as unknown as Repository<StationRegionMapping>,
      { find: jest.fn().mockResolvedValue([]) } as unknown as Repository<RegionSnapshot>,
    );
  });

  it('finds overall rankings from region summaries', async () => {
    queryBuilder.getRawMany.mockResolvedValue([
      {
        region_code: '1174010700',
        region_name: '암사동',
        sigungu_name: '강동구',
        sido_code: '11',
        sigungu_code: '11740',
        center_lat: '37.5501000',
        center_lng: '127.1276000',
        noise_score: 0.82,
        safety_score: 0.58,
        convenience_score: 0.58,
        traffic_score: 0.43,
        base_score: 0.82,
      },
      {
        region_code: '1130510100',
        region_name: '수유동',
        sigungu_name: '강북구',
        sido_code: '11',
        sigungu_code: '11305',
        center_lat: '37.6389000',
        center_lng: '127.0255000',
        noise_score: 0.7,
        safety_score: 0.7,
        convenience_score: 0.7,
        traffic_score: 0.7,
        base_score: 0.9,
      },
    ]);

    const response = await service.findRankings({
      category: 'overall',
      page: 1,
      size: 20,
    });

    expect(response).toEqual({
      category: 'overall',
      contract_type: 'monthly',
      keyword: null,
      page: 1,
      size: 20,
      total_count: 2,
      rankings: [
        {
          rank: 1,
          region_code: '1130510100',
          region_name: '수유동',
          sigungu_code: '11305',
          sigungu_name: '강북구',
          score: 90,
          housing_cost: { contract_type: 'monthly', value: null, unit: '만원/월' },
          commute_minutes: null,
          matched_subway_lines: [],
          scores: {
            traffic: 70,
            convenience: 70,
            safety: 70,
            noise: 70,
          },
        },
        {
          rank: 2,
          region_code: '1174010700',
          region_name: '암사동',
          sigungu_code: '11740',
          sigungu_name: '강동구',
          score: 82,
          housing_cost: { contract_type: 'monthly', value: null, unit: '만원/월' },
          commute_minutes: null,
          matched_subway_lines: [],
          scores: {
            traffic: 43,
            convenience: 58,
            safety: 58,
            noise: 82,
          },
        },
      ],
    });
  });

  it('filters rankings by subway line', async () => {
    queryBuilder.getRawMany.mockResolvedValue([
      {
        region_code: '1174010700',
        region_name: '암사동',
        sigungu_name: '강동구',
        sido_code: '11',
        sigungu_code: '11740',
        center_lat: null,
        center_lng: null,
        noise_score: 0.82,
        safety_score: 0.58,
        convenience_score: 0.58,
        traffic_score: 0.43,
        base_score: 0.82,
      },
      {
        region_code: '1130510100',
        region_name: '수유동',
        sigungu_name: '강북구',
        sido_code: '11',
        sigungu_code: '11305',
        center_lat: null,
        center_lng: null,
        noise_score: 0.7,
        safety_score: 0.7,
        convenience_score: 0.7,
        traffic_score: 0.7,
        base_score: 0.9,
      },
    ]);
    stationRegionMappingRepository.find.mockResolvedValue([
      {
        regionCode: '1130510100',
        station: {
          lines: ['4'],
        },
      } as StationRegionMapping,
    ]);

    const response = await service.findRankings({
      subway_line: '4호선',
    });

    expect(response.total_count).toBe(1);
    expect(response.rankings[0].region_code).toBe('1130510100');
    expect(response.rankings[0].matched_subway_lines).toEqual(['4']);
  });

  it('filters rankings by subway line keyword', async () => {
    queryBuilder.getRawMany.mockResolvedValue([
      {
        region_code: '1174010700',
        region_name: '암사동',
        sigungu_name: '강동구',
        sido_code: '11',
        sigungu_code: '11740',
        center_lat: null,
        center_lng: null,
        noise_score: 0.82,
        safety_score: 0.58,
        convenience_score: 0.58,
        traffic_score: 0.43,
        base_score: 0.82,
      },
      {
        region_code: '1130510100',
        region_name: '수유동',
        sigungu_name: '강북구',
        sido_code: '11',
        sigungu_code: '11305',
        center_lat: null,
        center_lng: null,
        noise_score: 0.7,
        safety_score: 0.7,
        convenience_score: 0.7,
        traffic_score: 0.7,
        base_score: 0.9,
      },
    ]);
    stationRegionMappingRepository.find.mockResolvedValue([
      {
        regionCode: '1130510100',
        station: {
          lines: ['4'],
        },
      } as StationRegionMapping,
    ]);

    const response = await service.findRankings({
      keyword: '4호선',
    });

    expect(response.keyword).toBe('4호선');
    expect(response.total_count).toBe(1);
    expect(response.rankings[0].region_code).toBe('1130510100');
    expect(response.rankings[0].rank).toBe(1);
    expect(response.rankings[0].matched_subway_lines).toEqual(['4']);
  });

  it('filters rankings by sigungu keyword', async () => {
    queryBuilder.getRawMany.mockResolvedValue([
      {
        region_code: '1130510100',
        region_name: '수유동',
        sigungu_name: '강북구',
        sido_code: '11',
        sigungu_code: '11305',
        center_lat: null,
        center_lng: null,
        noise_score: 0.7,
        safety_score: 0.7,
        convenience_score: 0.7,
        traffic_score: 0.7,
        base_score: 0.9,
      },
    ]);

    const response = await service.findRankings({
      keyword: '강북구',
    });

    expect(queryBuilder.andWhere).toHaveBeenCalledWith('region.sigungu_name LIKE :keyword', {
      keyword: '%강북구%',
    });
    expect(response.keyword).toBe('강북구');
    expect(response.total_count).toBe(1);
    expect(response.rankings[0].rank).toBe(1);
  });

  it('calculates commute minutes when session has target station', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    onboardingRepository.findOne.mockResolvedValue({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      targetStationId: 'station_222',
    });
    stationRepository.findOne.mockResolvedValue({
      stationId: 'station_222',
      lat: '37.6389000',
      lng: '127.0255000',
    });
    queryBuilder.getRawMany.mockResolvedValue([
      {
        region_code: '1130510100',
        region_name: '수유동',
        sigungu_name: '강북구',
        sido_code: '11',
        sigungu_code: '11305',
        center_lat: '37.6389000',
        center_lng: '127.0255000',
        noise_score: 0.7,
        safety_score: 0.7,
        convenience_score: 0.7,
        traffic_score: 0.7,
        base_score: 0.9,
      },
    ]);

    const response = await service.findRankings({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      sort: 'commute',
    });

    expect(response.rankings[0].commute_minutes).toBe(12);
  });

  it('uses Gangnam station as commute fallback when onboarding target station is null', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    onboardingRepository.findOne.mockResolvedValue({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      targetStationId: null,
    });
    stationRepository.findOne.mockResolvedValue({
      stationId: 'station_222',
      stationName: '강남역',
      lat: '37.6389000',
      lng: '127.0255000',
    });
    queryBuilder.getRawMany.mockResolvedValue([
      {
        region_code: '1130510100',
        region_name: '수유동',
        sigungu_name: '강북구',
        sido_code: '11',
        sigungu_code: '11305',
        center_lat: '37.6389000',
        center_lng: '127.0255000',
        noise_score: 0.7,
        safety_score: 0.7,
        convenience_score: 0.7,
        traffic_score: 0.7,
        base_score: 0.9,
      },
    ]);

    const response = await service.findRankings({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      sort: 'commute',
    });

    expect(response.rankings[0].commute_minutes).toBe(12);
    expect(stationRepository.findOne).toHaveBeenCalledWith({
      where: { stationName: '강남역' },
    });
  });

  it('throws INVALID_CATEGORY when category is invalid', async () => {
    await expect(
      service.findRankings({
        category: 'invalid',
      } as never),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws SESSION_NOT_FOUND when session does not exist', async () => {
    sessionRepository.exists.mockResolvedValue(false);

    await expect(
      service.findRankings({
        session_id: '550e8400-e29b-41d4-a716-446655440000',
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
