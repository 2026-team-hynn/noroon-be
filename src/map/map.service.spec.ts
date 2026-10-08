import { Repository } from 'typeorm';
import { RegionBoundary } from '../region/entities/region-boundary.entity';
import { RegionMapping } from '../region/entities/region-mapping.entity';
import { SigunguBoundary } from './entities/sigungu-boundary.entity';
import { MapService } from './map.service';
import { RegionSnapshot } from '../region/entities/region-snapshot.entity';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Session } from '../sessions/entities/session.entity';

type MockQueryBuilder = {
  innerJoin: jest.Mock;
  leftJoin: jest.Mock;
  select: jest.Mock;
  addSelect: jest.Mock;
  orderBy: jest.Mock;
  addOrderBy: jest.Mock;
  limit: jest.Mock;
  andWhere: jest.Mock;
  getRawMany: jest.Mock;
  getRawOne: jest.Mock;
};

describe('MapService', () => {
  let service: MapService;
  let regionMappingRepository: jest.Mocked<Pick<Repository<RegionMapping>, 'createQueryBuilder'>>;
  let regionBoundaryRepository: jest.Mocked<Pick<Repository<RegionBoundary>, 'createQueryBuilder'>>;
  let sigunguBoundaryRepository: jest.Mocked<
    Pick<Repository<SigunguBoundary>, 'createQueryBuilder'>
  >;
  let queryBuilder: MockQueryBuilder;

  beforeEach(() => {
    queryBuilder = {
      innerJoin: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getRawMany: jest.fn(),
      getRawOne: jest.fn(),
    };
    regionMappingRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
    };
    regionBoundaryRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
    };
    sigunguBoundaryRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
    };

    service = new MapService(
      regionMappingRepository as unknown as Repository<RegionMapping>,
      regionBoundaryRepository as unknown as Repository<RegionBoundary>,
      sigunguBoundaryRepository as unknown as Repository<SigunguBoundary>,
      { find: jest.fn().mockResolvedValue([]) } as unknown as Repository<RegionSnapshot>,
      { findOne: jest.fn().mockResolvedValue(null) } as unknown as Repository<Onboarding>,
      { exists: jest.fn().mockResolvedValue(true) } as unknown as Repository<Session>,
    );
  });

  it('finds map regions with summary score', async () => {
    queryBuilder.getRawMany.mockResolvedValue([
      {
        region_code: '1130510100',
        region_name: '수유동',
        sigungu_code: '11305',
        sigungu_name: '강북구',
        admin_code: '1130561000',
        admin_name: '수유1동',
        center_lat: '37.6389',
        center_lng: '127.0255',
        score: '82.5',
      },
    ]);

    await expect(service.findMapRegions({ keyword: '수유' })).resolves.toEqual({
      contract_type: 'monthly',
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
          score: 82.5,
          housing_cost: { contract_type: 'monthly', value: null, unit: '만원/월' },
          commute_minutes: null,
          is_compared: false,
        },
      ],
    });
  });

  it('always filters Seoul regions and applies sigungu filter', async () => {
    queryBuilder.getRawMany.mockResolvedValue([]);

    await service.findMapRegions({
      sigungu_code: '11305',
    });

    expect(queryBuilder.andWhere).toHaveBeenCalledWith('region.sido_code = :sidoCode', {
      sidoCode: '11',
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('region.sigungu_code = :sigunguCode', {
      sigunguCode: '11305',
    });
  });

  it('finds legal dong boundaries by sigungu code', async () => {
    const geometry = {
      type: 'Polygon' as const,
      coordinates: [
        [
          [127.0123, 37.5741],
          [127.0131, 37.5762],
          [127.0123, 37.5741],
        ],
      ],
    };

    queryBuilder.getRawMany.mockResolvedValue([
      {
        region_code: '1111017100',
        region_name: '숭인동',
        sigungu_code: '11110',
        sigungu_name: '종로구',
        center_lat: '37.5752871',
        center_lng: '127.0152194',
        score: null,
        geometry,
      },
    ]);

    await expect(service.findBoundaries({ sigungu_code: '11110' })).resolves.toEqual({
      boundaries: [
        {
          region_code: '1111017100',
          region_name: '숭인동',
          sigungu_code: '11110',
          sigungu_name: '종로구',
          center_lat: 37.5752871,
          center_lng: 127.0152194,
          geometry,
        },
      ],
    });
  });

  it('requires sigungu code or region codes when finding boundaries', async () => {
    await expect(service.findBoundaries({})).rejects.toMatchObject({
      response: {
        error: {
          code: 'INVALID_PARAMETER',
        },
      },
    });
  });

  it('finds a single legal dong boundary with score', async () => {
    const geometry = {
      type: 'Polygon' as const,
      coordinates: [
        [
          [127.0123, 37.5741],
          [127.0131, 37.5762],
          [127.0123, 37.5741],
        ],
      ],
    };

    queryBuilder.getRawOne.mockResolvedValue({
      region_code: '1111017100',
      region_name: '숭인동',
      sigungu_code: '11110',
      sigungu_name: '종로구',
      center_lat: '37.5752871',
      center_lng: '127.0152194',
      score: '82.5',
      geometry: JSON.stringify(geometry),
    });

    await expect(service.findBoundary('1111017100', { include_score: true })).resolves.toEqual({
      region_code: '1111017100',
      region_name: '숭인동',
      sigungu_code: '11110',
      sigungu_name: '종로구',
      center_lat: 37.5752871,
      center_lng: 127.0152194,
      score: 82.5,
      geometry,
    });
  });

  it('finds sigungu boundaries as GeoJSON FeatureCollection', async () => {
    const geometry = {
      type: 'Polygon' as const,
      coordinates: [
        [
          [127.0123, 37.5741],
          [127.0131, 37.5762],
          [127.0165, 37.5754],
          [127.0123, 37.5741],
        ],
      ],
    };

    queryBuilder.getRawMany.mockResolvedValue([
      {
        sigungu_code: '11305',
        sigungu_name: '강북구',
        sido_code: '11',
        sido_name: '서울특별시',
        center_lat: '37.6397',
        center_lng: '127.0256',
        geometry,
      },
    ]);

    await expect(service.findSigunguBoundaries({})).resolves.toEqual({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {
            sigungu_code: '11305',
            sigungu_name: '강북구',
            sido_code: '11',
            sido_name: '서울특별시',
            center_lat: 37.6397,
            center_lng: 127.0256,
          },
          geometry,
        },
      ],
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('boundary.sido_code = :sidoCode', {
      sidoCode: '11',
    });
  });

  it('rejects invalid sigungu code when finding a single sigungu boundary', async () => {
    await expect(service.findSigunguBoundary('1130', {})).rejects.toMatchObject({
      response: {
        error: {
          code: 'INVALID_SIGUNGU_CODE',
        },
      },
    });
  });
});
