import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, Repository } from 'typeorm';
import { averageHousingValue, selectContractSnapshot } from '../common/contract-snapshot';
import { ContractType, housingCost, resolveContractType } from '../common/housing-contract';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { RegionSnapshot } from '../region/entities/region-snapshot.entity';
import { Session } from '../sessions/entities/session.entity';
import { RegionBoundary, GeoJsonGeometry } from '../region/entities/region-boundary.entity';
import { RegionMapping } from '../region/entities/region-mapping.entity';
import { RegionSummary } from '../region/entities/region-summary.entity';
import { MapBoundariesQueryDto } from './dto/map-boundaries-query.dto';
import { MapRegionBoundaryQueryDto } from './dto/map-region-boundary-query.dto';
import {
  MapBoundaryItemResponseDto,
  MapBoundariesResponseDto,
} from './dto/map-boundary-response.dto';
import { MapRegionsQueryDto } from './dto/map-regions-query.dto';
import { MapRegionItemResponseDto, MapRegionsResponseDto } from './dto/map-regions-response.dto';
import {
  MapSigunguBoundariesQueryDto,
  MapSigunguBoundaryQueryDto,
} from './dto/map-sigungu-boundary-query.dto';
import {
  MapSigunguBoundariesResponseDto,
  MapSigunguBoundaryFeatureResponseDto,
} from './dto/map-sigungu-boundary-response.dto';
import { SigunguBoundary } from './entities/sigungu-boundary.entity';

interface MapRegionRaw {
  region_code: string;
  region_name: string;
  sigungu_code: string;
  sigungu_name: string | null;
  admin_code: string;
  admin_name: string;
  center_lat: number | string | null;
  center_lng: number | string | null;
  score: number | string | null;
}

interface MapBoundaryRaw {
  region_code: string;
  region_name: string;
  sigungu_code: string;
  sigungu_name: string | null;
  center_lat: number | string | null;
  center_lng: number | string | null;
  score: number | string | null;
  geometry: GeoJsonGeometry | string;
}

interface MapSigunguBoundaryRaw {
  sigungu_code: string;
  sigungu_name: string;
  sido_code: string;
  sido_name: string;
  center_lat: number | string | null;
  center_lng: number | string | null;
  geometry: GeoJsonGeometry | string;
}

interface Bounds {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

const SEOUL_SIDO_CODE = '11';
const REGION_CODE_PATTERN = /^\d{10}$/;
const SIGUNGU_CODE_PATTERN = /^\d{5}$/;
const SIMPLIFY_STEP = 8;

@Injectable()
export class MapService {
  constructor(
    @InjectRepository(RegionMapping)
    private readonly regionMappingRepository: Repository<RegionMapping>,
    @InjectRepository(RegionBoundary)
    private readonly regionBoundaryRepository: Repository<RegionBoundary>,
    @InjectRepository(SigunguBoundary)
    private readonly sigunguBoundaryRepository: Repository<SigunguBoundary>,
    @InjectRepository(RegionSnapshot)
    private readonly snapshotRepository: Repository<RegionSnapshot>,
    @InjectRepository(Onboarding)
    private readonly onboardingRepository: Repository<Onboarding>,
    @InjectRepository(Session)
    private readonly sessionRepository: Repository<Session>,
  ) {}

  async findMapRegions(query: MapRegionsQueryDto): Promise<MapRegionsResponseDto> {
    if (
      query.session_id &&
      !(await this.sessionRepository.exists({ where: { sessionId: query.session_id } }))
    ) {
      throw new NotFoundException({
        error: { code: 'SESSION_NOT_FOUND', message: '세션 정보를 찾을 수 없습니다.' },
      });
    }
    const onboarding = query.session_id
      ? await this.onboardingRepository.findOne({ where: { sessionId: query.session_id } })
      : null;
    const contractType = resolveContractType(onboarding?.contractType, query.contract_type);
    const queryBuilder = this.regionMappingRepository
      .createQueryBuilder('mapping')
      .innerJoin('mapping.region', 'region')
      .leftJoin(RegionSummary, 'summary', 'summary.region_code = region.region_code')
      .select([
        'region.region_code AS region_code',
        'region.region_name AS region_name',
        'region.sigungu_code AS sigungu_code',
        'region.sigungu_name AS sigungu_name',
        'mapping.admin_code AS admin_code',
        'mapping.admin_name AS admin_name',
        'region.center_lat AS center_lat',
        'region.center_lng AS center_lng',
        'summary.base_score AS score',
      ])
      .orderBy('mapping.admin_name', 'ASC')
      .addOrderBy('region.region_name', 'ASC');

    queryBuilder.andWhere('region.sido_code = :sidoCode', {
      sidoCode: SEOUL_SIDO_CODE,
    });

    if (query.sigungu_code) {
      queryBuilder.andWhere('region.sigungu_code = :sigunguCode', {
        sigunguCode: query.sigungu_code,
      });
    }

    const keyword = query.keyword?.trim();
    if (keyword) {
      queryBuilder.andWhere(
        new Brackets((subQueryBuilder) => {
          subQueryBuilder
            .where('region.region_name LIKE :keyword', {
              keyword: `%${keyword}%`,
            })
            .orWhere('mapping.admin_name LIKE :keyword', {
              keyword: `%${keyword}%`,
            })
            .orWhere('region.sigungu_name LIKE :keyword', {
              keyword: `%${keyword}%`,
            });
        }),
      );
    }

    const rows = await queryBuilder.getRawMany<MapRegionRaw>();
    const snapshots = rows.length
      ? await this.snapshotRepository.find({
          where: { regionCode: In(rows.map((row) => row.region_code)) },
        })
      : [];
    const snapshotMap = new Map(snapshots.map((snapshot) => [snapshot.regionCode, snapshot]));

    return {
      contract_type: contractType,
      regions: rows.map((row) =>
        this.toResponseDto(row, contractType, snapshotMap.get(row.region_code) ?? null),
      ),
    };
  }

  private toResponseDto(
    row: MapRegionRaw,
    contractType: ContractType,
    snapshot: RegionSnapshot | null,
  ): MapRegionItemResponseDto {
    return {
      region_code: row.region_code,
      region_name: row.region_name,
      sigungu_code: row.sigungu_code,
      sigungu_name: row.sigungu_name,
      admin_code: row.admin_code,
      admin_name: row.admin_name,
      center_lat: row.center_lat === null ? null : Number(row.center_lat),
      center_lng: row.center_lng === null ? null : Number(row.center_lng),
      score: row.score === null ? null : Number(row.score),
      housing_cost: housingCost(
        contractType,
        averageHousingValue(selectContractSnapshot(snapshot?.housingSnapshot, contractType)),
      ),
      commute_minutes: null,
      is_compared: false,
    };
  }

  async findBoundaries(query: MapBoundariesQueryDto): Promise<MapBoundariesResponseDto> {
    const regionCodes = this.parseRegionCodes(query.region_codes);

    if (!query.sigungu_code && regionCodes.length === 0) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_PARAMETER',
          message: '잘못된 요청입니다.',
        },
      });
    }

    const queryBuilder = this.createBoundaryQueryBuilder(Boolean(query.include_score));

    if (query.sigungu_code) {
      queryBuilder.andWhere('region.sigungu_code = :sigunguCode', {
        sigunguCode: query.sigungu_code,
      });
    }

    if (regionCodes.length > 0) {
      queryBuilder.andWhere('boundary.region_code IN (:...regionCodes)', {
        regionCodes,
      });
    }

    const rows = await queryBuilder
      .orderBy('region.sigungu_name', 'ASC')
      .addOrderBy('region.region_name', 'ASC')
      .getRawMany<MapBoundaryRaw>();

    if (rows.length === 0) {
      throw new NotFoundException({
        error: {
          code: 'BOUNDARY_NOT_FOUND',
          message: '지역 경계 정보를 찾을 수 없습니다.',
        },
      });
    }

    return {
      boundaries: rows.map((row) => this.toBoundaryResponseDto(row, Boolean(query.include_score))),
    };
  }

  async findBoundary(
    regionCode: string,
    query: MapRegionBoundaryQueryDto,
  ): Promise<MapBoundaryItemResponseDto> {
    if (!REGION_CODE_PATTERN.test(regionCode)) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_REGION_CODE',
          message: '유효하지 않은 지역 코드입니다.',
        },
      });
    }

    const row = await this.createBoundaryQueryBuilder(Boolean(query.include_score))
      .andWhere('boundary.region_code = :regionCode', { regionCode })
      .getRawOne<MapBoundaryRaw>();

    if (!row) {
      throw new NotFoundException({
        error: {
          code: 'BOUNDARY_NOT_FOUND',
          message: '지역 경계 정보를 찾을 수 없습니다.',
        },
      });
    }

    return this.toBoundaryResponseDto(row, Boolean(query.include_score));
  }

  async findSigunguBoundaries(
    query: MapSigunguBoundariesQueryDto,
  ): Promise<MapSigunguBoundariesResponseDto> {
    const sidoCode = query.sido_code ?? SEOUL_SIDO_CODE;
    const bounds = this.parseBounds(query.bounds);
    const shouldSimplify = query.simplify ?? true;

    const queryBuilder = this.sigunguBoundaryRepository
      .createQueryBuilder('boundary')
      .select([
        'boundary.sigungu_code AS sigungu_code',
        'boundary.sigungu_name AS sigungu_name',
        'boundary.sido_code AS sido_code',
        'boundary.sido_name AS sido_name',
        'boundary.center_lat AS center_lat',
        'boundary.center_lng AS center_lng',
        'boundary.geometry AS geometry',
      ])
      .andWhere('boundary.sido_code = :sidoCode', { sidoCode });

    if (bounds) {
      queryBuilder
        .andWhere('boundary.center_lng BETWEEN :minLng AND :maxLng', {
          minLng: bounds.minLng,
          maxLng: bounds.maxLng,
        })
        .andWhere('boundary.center_lat BETWEEN :minLat AND :maxLat', {
          minLat: bounds.minLat,
          maxLat: bounds.maxLat,
        });
    }

    const rows = await queryBuilder
      .orderBy('boundary.sigungu_name', 'ASC')
      .getRawMany<MapSigunguBoundaryRaw>();

    if (rows.length === 0) {
      throw new NotFoundException({
        error: {
          code: 'SIGUNGU_BOUNDARY_NOT_FOUND',
          message: '시군구 경계 정보를 찾을 수 없습니다.',
        },
      });
    }

    return {
      type: 'FeatureCollection',
      features: rows.map((row) => this.toSigunguBoundaryFeature(row, shouldSimplify)),
    };
  }

  async findSigunguBoundary(
    sigunguCode: string,
    query: MapSigunguBoundaryQueryDto,
  ): Promise<MapSigunguBoundaryFeatureResponseDto> {
    if (!SIGUNGU_CODE_PATTERN.test(sigunguCode)) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_SIGUNGU_CODE',
          message: '유효하지 않은 시군구 코드입니다.',
        },
      });
    }

    const row = await this.sigunguBoundaryRepository
      .createQueryBuilder('boundary')
      .select([
        'boundary.sigungu_code AS sigungu_code',
        'boundary.sigungu_name AS sigungu_name',
        'boundary.sido_code AS sido_code',
        'boundary.sido_name AS sido_name',
        'boundary.center_lat AS center_lat',
        'boundary.center_lng AS center_lng',
        'boundary.geometry AS geometry',
      ])
      .andWhere('boundary.sigungu_code = :sigunguCode', { sigunguCode })
      .getRawOne<MapSigunguBoundaryRaw>();

    if (!row) {
      throw new NotFoundException({
        error: {
          code: 'SIGUNGU_BOUNDARY_NOT_FOUND',
          message: '시군구 경계 정보를 찾을 수 없습니다.',
        },
      });
    }

    return this.toSigunguBoundaryFeature(row, Boolean(query.simplify));
  }

  private createBoundaryQueryBuilder(includeScore: boolean) {
    const queryBuilder = this.regionBoundaryRepository
      .createQueryBuilder('boundary')
      .innerJoin('boundary.region', 'region')
      .select([
        'region.region_code AS region_code',
        'region.region_name AS region_name',
        'region.sigungu_code AS sigungu_code',
        'region.sigungu_name AS sigungu_name',
        'region.center_lat AS center_lat',
        'region.center_lng AS center_lng',
        'boundary.geometry AS geometry',
      ])
      .andWhere('region.sido_code = :sidoCode', {
        sidoCode: SEOUL_SIDO_CODE,
      });

    if (includeScore) {
      queryBuilder
        .leftJoin(RegionSummary, 'summary', 'summary.region_code = region.region_code')
        .addSelect('summary.base_score', 'score');
    } else {
      queryBuilder.addSelect('NULL', 'score');
    }

    return queryBuilder;
  }

  private parseRegionCodes(regionCodes?: string): string[] {
    if (!regionCodes) {
      return [];
    }

    const parsedRegionCodes = regionCodes
      .split(',')
      .map((regionCode) => regionCode.trim())
      .filter(Boolean);

    if (
      parsedRegionCodes.length === 0 ||
      parsedRegionCodes.some((regionCode) => !REGION_CODE_PATTERN.test(regionCode))
    ) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_PARAMETER',
          message: '잘못된 요청입니다.',
        },
      });
    }

    return Array.from(new Set(parsedRegionCodes));
  }

  private toBoundaryResponseDto(
    row: MapBoundaryRaw,
    includeScore: boolean,
  ): MapBoundaryItemResponseDto {
    return {
      region_code: row.region_code,
      region_name: row.region_name,
      sigungu_code: row.sigungu_code,
      sigungu_name: row.sigungu_name,
      center_lat: row.center_lat === null ? null : Number(row.center_lat),
      center_lng: row.center_lng === null ? null : Number(row.center_lng),
      ...(includeScore && {
        score: row.score === null ? null : Number(row.score),
      }),
      geometry: this.parseGeometry(row.geometry),
    };
  }

  private parseGeometry(geometry: GeoJsonGeometry | string): GeoJsonGeometry {
    return typeof geometry === 'string' ? (JSON.parse(geometry) as GeoJsonGeometry) : geometry;
  }

  private parseBounds(bounds?: string): Bounds | null {
    if (!bounds) {
      return null;
    }

    const values = bounds.split(',').map((value) => Number(value.trim()));

    if (
      values.length !== 4 ||
      values.some((value) => Number.isNaN(value)) ||
      values[0] >= values[2] ||
      values[1] >= values[3] ||
      values[0] < -180 ||
      values[2] > 180 ||
      values[1] < -90 ||
      values[3] > 90
    ) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_PARAMETER',
          message: '잘못된 요청입니다.',
        },
      });
    }

    return {
      minLng: values[0],
      minLat: values[1],
      maxLng: values[2],
      maxLat: values[3],
    };
  }

  private toSigunguBoundaryFeature(
    row: MapSigunguBoundaryRaw,
    shouldSimplify: boolean,
  ): MapSigunguBoundaryFeatureResponseDto {
    const geometry = this.parseGeometry(row.geometry);

    return {
      type: 'Feature',
      properties: {
        sigungu_code: row.sigungu_code,
        sigungu_name: row.sigungu_name,
        sido_code: row.sido_code,
        sido_name: row.sido_name,
        center_lat: row.center_lat === null ? null : Number(row.center_lat),
        center_lng: row.center_lng === null ? null : Number(row.center_lng),
      },
      geometry: shouldSimplify ? this.simplifyGeometry(geometry) : geometry,
    };
  }

  private simplifyGeometry(geometry: GeoJsonGeometry): GeoJsonGeometry {
    if (geometry.type === 'Polygon') {
      return {
        type: geometry.type,
        coordinates: (geometry.coordinates as number[][][]).map((ring) => this.simplifyRing(ring)),
      };
    }

    return {
      type: geometry.type,
      coordinates: (geometry.coordinates as number[][][][]).map((polygon) =>
        polygon.map((ring) => this.simplifyRing(ring)),
      ),
    };
  }

  private simplifyRing(ring: number[][]): number[][] {
    if (ring.length <= SIMPLIFY_STEP || ring.length <= 4) {
      return ring;
    }

    const simplified = ring.filter((_, index) => index === 0 || index % SIMPLIFY_STEP === 0);
    const last = ring[ring.length - 1];
    const tail = simplified[simplified.length - 1];

    if (tail[0] !== last[0] || tail[1] !== last[1]) {
      simplified.push(last);
    }

    if (simplified.length < 4) {
      return ring;
    }

    return simplified;
  }
}
