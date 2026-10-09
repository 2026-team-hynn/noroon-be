import { BadRequestException, GoneException, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Region } from '../region/entities/region.entity';
import { RegionSnapshot } from '../region/entities/region-snapshot.entity';
import { RegionSummary } from '../region/entities/region-summary.entity';
import { StationRegionMapping } from '../region/entities/station-region-mapping.entity';
import { Session } from '../sessions/entities/session.entity';
import { Station } from '../stations/entities/station.entity';
import { ComparisonsService } from './comparisons.service';
import { ComparisonLog } from './entities/comparison-log.entity';

describe('ComparisonsService', () => {
  let service: ComparisonsService;
  let comparisonLogRepository: jest.Mocked<Pick<Repository<ComparisonLog>, 'save' | 'findOne'>>;
  let sessionRepository: jest.Mocked<Pick<Repository<Session>, 'exists'>>;
  let onboardingRepository: jest.Mocked<Pick<Repository<Onboarding>, 'findOne'>>;
  let regionRepository: jest.Mocked<Pick<Repository<Region>, 'find'>>;
  let regionSnapshotRepository: jest.Mocked<Pick<Repository<RegionSnapshot>, 'findOne'>>;
  let regionSummaryRepository: jest.Mocked<Pick<Repository<RegionSummary>, 'find'>>;
  let stationRepository: jest.Mocked<Pick<Repository<Station>, 'findOne'>>;
  let stationRegionMappingRepository: jest.Mocked<Pick<Repository<StationRegionMapping>, 'find'>>;

  beforeEach(() => {
    delete process.env.AI_SERVER_BASE_URL;
    comparisonLogRepository = {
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
    regionSnapshotRepository = {
      findOne: jest.fn(),
    };
    regionSnapshotRepository.findOne.mockResolvedValue(null);
    regionSummaryRepository = {
      find: jest.fn(),
    };
    stationRepository = {
      findOne: jest.fn(),
    };
    stationRepository.findOne.mockResolvedValue(null);
    stationRegionMappingRepository = {
      find: jest.fn(),
    };
    stationRegionMappingRepository.find.mockResolvedValue([]);

    service = new ComparisonsService(
      comparisonLogRepository as unknown as Repository<ComparisonLog>,
      sessionRepository as unknown as Repository<Session>,
      onboardingRepository as unknown as Repository<Onboarding>,
      regionRepository as unknown as Repository<Region>,
      regionSnapshotRepository as unknown as Repository<RegionSnapshot>,
      regionSummaryRepository as unknown as Repository<RegionSummary>,
      stationRepository as unknown as Repository<Station>,
      stationRegionMappingRepository as unknown as Repository<StationRegionMapping>,
    );
  });

  it('creates comparison log with selected regions', async () => {
    sessionRepository.exists.mockResolvedValue(true);
    regionRepository.find.mockResolvedValue([
      { regionCode: '1130510100' } as Region,
      { regionCode: '1129013300' } as Region,
    ]);
    regionSummaryRepository.find.mockResolvedValue([
      {
        regionCode: '1130510100',
        featureVersion: '2026.06',
        modelVersion: 'model-v1',
      } as RegionSummary,
    ]);

    const response = await service.createComparison({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      region_codes: ['1130510100', '1129013300'],
    });

    expect(response.comparison_id).toEqual(expect.any(String));
    expect(response.expires_at).toEqual(expect.any(String));
    expect(comparisonLogRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        comparisonId: response.comparison_id,
        sessionId: '550e8400-e29b-41d4-a716-446655440000',
        regionCodes: ['1130510100', '1129013300'],
        featureVersion: '2026.06',
        modelVersion: 'model-v1',
        resultPayload: expect.objectContaining({
          comparison_id: response.comparison_id,
          expires_at: response.expires_at,
        }),
        expiresAt: expect.any(Date),
      }),
    );
  });

  it('requests the contract-specific AI comparison summary', async () => {
    process.env.AI_SERVER_BASE_URL = 'http://ai:8000';
    regionRepository.find.mockResolvedValue([
      { regionCode: '1130510100' } as Region,
      { regionCode: '1129013300' } as Region,
    ]);
    regionSummaryRepository.find.mockResolvedValue([]);
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ summary: '두 지역의 교통과 주거비를 비교했어요.' }),
    } as Response);

    try {
      await service.createComparison({ region_codes: ['1130510100', '1129013300'] });

      expect(fetchMock).toHaveBeenCalledWith(
        'http://ai:8000/api/v1/regions/comparison-summary',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            region_codes: ['1130510100', '1129013300'],
            contract_type: 'monthly',
          }),
        }),
      );
      expect(comparisonLogRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ aiSummary: '두 지역의 교통과 주거비를 비교했어요.' }),
      );
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('finds comparison result with category top regions', async () => {
    comparisonLogRepository.findOne.mockResolvedValue({
      comparisonId: '550e8400-e29b-41d4-a716-446655440002',
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      regionCodes: ['1130510100', '1129013300'],
    } as ComparisonLog);
    regionRepository.find.mockResolvedValue([
      {
        regionCode: '1130510100',
        regionName: '수유동',
        sigunguName: '강북구',
        centerLat: '37.6389000',
        centerLng: '127.0255000',
      } as Region,
      {
        regionCode: '1129013300',
        regionName: '장위동',
        sigunguName: '성북구',
        centerLat: '37.6140000',
        centerLng: '127.0430000',
      } as Region,
    ]);
    regionSummaryRepository.find.mockResolvedValue([
      {
        regionCode: '1130510100',
        trafficScore: 0.91,
        convenienceScore: 0.81,
        safetyScore: 0.74,
        noiseScore: 0.65,
        baseScore: 0.82,
      } as RegionSummary,
      {
        regionCode: '1129013300',
        trafficScore: 0.85,
        convenienceScore: 0.9,
        safetyScore: 0.8,
        noiseScore: 0.7,
        baseScore: 0.8,
      } as RegionSummary,
    ]);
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
    stationRegionMappingRepository.find.mockResolvedValue([
      {
        station: {
          stationId: 'station_004',
          stationName: '수유역',
          lines: ['4'],
        },
      } as StationRegionMapping,
    ]);

    const response = await service.findComparisonResult('550e8400-e29b-41d4-a716-446655440002');

    expect(response).toMatchObject({
      comparison_id: '550e8400-e29b-41d4-a716-446655440002',
      category_top_regions: {
        traffic: '수유동',
        convenience: '장위동',
        safety: '장위동',
        noise: '장위동',
      },
    });
    expect(response.regions[0]).toMatchObject({
      region_code: '1130510100',
      region_name: '수유동',
      score: 82,
      commute_minutes: 12,
      scores: {
        traffic: 91,
        convenience: 81,
        safety: 74,
        noise: 65,
      },
      nearby_stations: [
        {
          station_id: 'station_004',
          station_name: '수유역',
          lines: ['4'],
        },
      ],
    });
    expect(response.ai_summary).toContain('수유동, 장위동을 비교했어요.');
  });

  it('returns the stored comparison snapshot without rebuilding it', async () => {
    const payload = {
      comparison_id: '550e8400-e29b-41d4-a716-446655440002',
      contract_type: 'monthly',
      target_station: {
        station_id: 'station_222',
        station_name: '강남역',
        lines: ['2'],
      },
      expires_at: '2099-11-09T00:00:00.000Z',
      regions: [],
      category_top_regions: {
        traffic: null,
        convenience: null,
        safety: null,
        noise: null,
      },
      ai_summary: null,
    };
    comparisonLogRepository.findOne.mockResolvedValue({
      resultPayload: payload,
      expiresAt: new Date('2099-11-09T00:00:00.000Z'),
    } as ComparisonLog);

    await expect(
      service.findComparisonResult('550e8400-e29b-41d4-a716-446655440002'),
    ).resolves.toEqual(payload);
    expect(regionRepository.find).not.toHaveBeenCalled();
  });

  it('throws COMPARISON_EXPIRED for an expired shared result', async () => {
    comparisonLogRepository.findOne.mockResolvedValue({
      expiresAt: new Date('2026-01-01T00:00:00.000Z'),
      resultPayload: {},
    } as ComparisonLog);

    await expect(
      service.findComparisonResult('550e8400-e29b-41d4-a716-446655440002'),
    ).rejects.toThrow(GoneException);
  });

  it('uses Gangnam station as commute fallback when onboarding target station is null', async () => {
    comparisonLogRepository.findOne.mockResolvedValue({
      comparisonId: '550e8400-e29b-41d4-a716-446655440002',
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      regionCodes: ['1130510100', '1129013300'],
    } as ComparisonLog);
    regionRepository.find.mockResolvedValue([
      {
        regionCode: '1130510100',
        regionName: '수유동',
        sigunguName: '강북구',
        centerLat: '37.6389000',
        centerLng: '127.0255000',
      } as Region,
      {
        regionCode: '1129013300',
        regionName: '장위동',
        sigunguName: '성북구',
        centerLat: '37.6140000',
        centerLng: '127.0430000',
      } as Region,
    ]);
    regionSummaryRepository.find.mockResolvedValue([
      {
        regionCode: '1130510100',
        trafficScore: 0.91,
        convenienceScore: 0.81,
        safetyScore: 0.74,
        noiseScore: 0.65,
        baseScore: 0.82,
      } as RegionSummary,
      {
        regionCode: '1129013300',
        trafficScore: 0.85,
        convenienceScore: 0.9,
        safetyScore: 0.8,
        noiseScore: 0.7,
        baseScore: 0.8,
      } as RegionSummary,
    ]);
    onboardingRepository.findOne.mockResolvedValue({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      targetStationId: null,
    } as Onboarding);
    stationRepository.findOne.mockResolvedValue({
      stationId: 'station_222',
      stationName: '강남역',
      lat: '37.6389000',
      lng: '127.0255000',
    } as Station);
    stationRegionMappingRepository.find.mockResolvedValue([]);

    const response = await service.findComparisonResult('550e8400-e29b-41d4-a716-446655440002');

    expect(response.regions[0].commute_minutes).toBe(12);
    expect(stationRepository.findOne).toHaveBeenCalledWith({
      where: { stationName: '강남역' },
    });
  });

  it('throws INVALID_REGION_COUNT when region count is invalid', async () => {
    await expect(
      service.createComparison({
        region_codes: ['1130510100'],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws REGION_NOT_FOUND when selected region does not exist', async () => {
    regionRepository.find.mockResolvedValue([{ regionCode: '1130510100' } as Region]);
    regionSummaryRepository.find.mockResolvedValue([]);

    await expect(
      service.createComparison({
        region_codes: ['1130510100', '1129013300'],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws COMPARISON_NOT_FOUND when comparison result does not exist', async () => {
    comparisonLogRepository.findOne.mockResolvedValue(null);

    await expect(
      service.findComparisonResult('550e8400-e29b-41d4-a716-446655440002'),
    ).rejects.toThrow(NotFoundException);
  });
});
