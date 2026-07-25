import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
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

const SEOUL_SIDO_CODE = '11';
const REGION_CODE_PATTERN = /^\d{10}$/;

@Injectable()
export class MapService {
  constructor(
    @InjectRepository(RegionMapping)
    private readonly regionMappingRepository: Repository<RegionMapping>,
    @InjectRepository(RegionBoundary)
    private readonly regionBoundaryRepository: Repository<RegionBoundary>,
  ) {}

  async findMapRegions(query: MapRegionsQueryDto): Promise<MapRegionsResponseDto> {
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
      .addOrderBy('region.region_name', 'ASC')
      .limit(500);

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

    return {
      regions: rows.map((row) => this.toResponseDto(row)),
    };
  }

  private toResponseDto(row: MapRegionRaw): MapRegionItemResponseDto {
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
      average_monthly_rent: null,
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
}
