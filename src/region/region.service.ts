import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, Repository } from 'typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Session } from '../sessions/entities/session.entity';
import { Station } from '../stations/entities/station.entity';
import {
  DeleteRecentRegionSearchDto,
  SaveRecentRegionSearchDto,
} from './dto/recent-region-search.dto';
import {
  MatchedStationResponseDto,
  RecentRegionSearchesResponseDto,
  RegionListItemResponseDto,
  RegionSearchMessageResponseDto,
  RegionsResponseDto,
  SearchRegionItemResponseDto,
  SearchRegionsResponseDto,
} from './dto/region-response.dto';
import {
  RecentRegionSearchQueryDto,
  RegionSearchSort,
  RegionsQueryDto,
  SearchRegionsQueryDto,
} from './dto/region-query.dto';
import { SearchKeywordLog } from './entities/search-keyword-log.entity';
import { StationRegionMapping } from './entities/station-region-mapping.entity';
import { Region } from './entities/region.entity';
import { RegionMapping } from './entities/region-mapping.entity';
import { RegionSummary } from './entities/region-summary.entity';

interface RegionListRaw {
  region_code: string;
  region_name: string;
  sigungu_code: string;
  sigungu_name: string | null;
  admin_code: string | null;
  admin_name: string | null;
  center_lat: number | string | null;
  center_lng: number | string | null;
}

interface SearchRegionRaw {
  region_code: string;
  region_name: string;
  sigungu_name: string | null;
  center_lat: number | string | null;
  center_lng: number | string | null;
  housing_score: number | string | null;
  short_summary: string | null;
}

const SEOUL_SIDO_CODE = '11';
const DEFAULT_PAGE = 1;
const DEFAULT_SIZE = 20;
const RECENT_SEARCH_DEFAULT_SIZE = 10;

@Injectable()
export class RegionService {
  constructor(
    @InjectRepository(Region)
    private readonly regionRepository: Repository<Region>,

    @InjectRepository(RegionMapping)
    private readonly regionMappingRepository: Repository<RegionMapping>,

    @InjectRepository(SearchKeywordLog)
    private readonly searchKeywordLogRepository: Repository<SearchKeywordLog>,

    @InjectRepository(StationRegionMapping)
    private readonly stationRegionMappingRepository: Repository<StationRegionMapping>,

    @InjectRepository(Session)
    private readonly sessionRepository: Repository<Session>,

    @InjectRepository(Onboarding)
    private readonly onboardingRepository: Repository<Onboarding>,

    @InjectRepository(Station)
    private readonly stationRepository: Repository<Station>,
  ) {}

  // 법정동 코드 → 지역 상세 (매핑 포함)
  async findByRegionCode(regionCode: string): Promise<Region> {
    const region = await this.regionRepository.findOne({
      where: { regionCode },
      relations: ['mappings'],
    });

    if (!region) {
      throw new NotFoundException({
        error: {
          code: 'REGION_NOT_FOUND',
          message: '해당 지역을 찾을 수 없습니다',
        },
      });
    }

    return region;
  }

  // 행정동 코드 → 연결된 법정동 목록
  async findRegionsByAdminCode(adminCode: string): Promise<RegionMapping[]> {
    return this.regionMappingRepository.find({
      where: { adminCode },
      relations: ['region'],
    });
  }

  // 행정동 코드 → 법정동 코드 목록 (점수 계산용)
  async getRegionCodesByAdminCode(adminCode: string): Promise<string[]> {
    const mappings = await this.regionMappingRepository.find({
      where: { adminCode },
      select: ['regionCode'],
    });

    return mappings.map((m) => m.regionCode);
  }

  // 전체 지역 목록
  async findAll(): Promise<Region[]> {
    return this.regionRepository.find({ relations: ['mappings'] });
  }

  async findRegions(query: RegionsQueryDto): Promise<RegionsResponseDto> {
    if (query.sido_code && query.sido_code !== SEOUL_SIDO_CODE) {
      return {
        regions: [],
      };
    }

    const queryBuilder = this.regionRepository
      .createQueryBuilder('region')
      .leftJoin(RegionMapping, 'mapping', 'mapping.region_code = region.region_code')
      .select([
        'region.region_code AS region_code',
        'region.region_name AS region_name',
        'region.sigungu_code AS sigungu_code',
        'region.sigungu_name AS sigungu_name',
        'mapping.admin_code AS admin_code',
        'mapping.admin_name AS admin_name',
        'region.center_lat AS center_lat',
        'region.center_lng AS center_lng',
      ])
      .where('region.sido_code = :sidoCode', {
        sidoCode: SEOUL_SIDO_CODE,
      })
      .orderBy('region.sigungu_name', 'ASC')
      .addOrderBy('region.region_name', 'ASC')
      .addOrderBy('mapping.admin_name', 'ASC');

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
            .orWhere('region.sigungu_name LIKE :keyword', {
              keyword: `%${keyword}%`,
            })
            .orWhere('mapping.admin_name LIKE :keyword', {
              keyword: `%${keyword}%`,
            });
        }),
      );
    }

    const rows = await queryBuilder.getRawMany<RegionListRaw>();

    return {
      regions: rows.map((row) => this.toRegionListItemResponseDto(row)),
    };
  }

  async searchRegions(query: SearchRegionsQueryDto): Promise<SearchRegionsResponseDto> {
    const keyword = query.keyword?.trim();

    if (!keyword) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_KEYWORD',
          message: '검색어를 입력해주세요.',
        },
      });
    }

    const sort = query.sort ?? 'relevance';
    this.validateSearchSort(sort, query);

    if (query.session_id) {
      await this.assertSessionExists(query.session_id);
    }

    const page = query.page ?? DEFAULT_PAGE;
    const size = query.size ?? DEFAULT_SIZE;
    const stationMatches = await this.findMatchedStationsByKeyword(keyword);
    const matchedRegionCodes = Array.from(stationMatches.keys());
    const queryBuilder = this.regionRepository
      .createQueryBuilder('region')
      .leftJoin(RegionSummary, 'summary', 'summary.region_code = region.region_code')
      .select([
        'region.region_code AS region_code',
        'region.region_name AS region_name',
        'region.sigungu_name AS sigungu_name',
        'region.center_lat AS center_lat',
        'region.center_lng AS center_lng',
        'summary.housing_score AS housing_score',
        'summary.summary AS short_summary',
      ])
      .where('region.sido_code = :sidoCode', {
        sidoCode: SEOUL_SIDO_CODE,
      })
      .andWhere(
        new Brackets((subQueryBuilder) => {
          subQueryBuilder
            .where('region.region_name LIKE :keyword', {
              keyword: `%${keyword}%`,
            })
            .orWhere('region.sigungu_name LIKE :keyword', {
              keyword: `%${keyword}%`,
            });

          if (matchedRegionCodes.length > 0) {
            subQueryBuilder.orWhere('region.region_code IN (:...matchedRegionCodes)', {
              matchedRegionCodes,
            });
          }
        }),
      );

    const rows = await queryBuilder
      .orderBy('region.region_name', 'ASC')
      .getRawMany<SearchRegionRaw>();
    const targetStation = await this.findTargetStation(query.session_id);
    const regions = rows.map((row) =>
      this.toSearchRegionItemResponseDto(
        row,
        stationMatches.get(row.region_code) ?? [],
        query,
        targetStation,
      ),
    );
    const housingScoreMap = new Map(
      rows.map((row) => [
        row.region_code,
        row.housing_score === null ? null : Number(row.housing_score),
      ]),
    );
    const sortedRegions = this.sortSearchRegions(regions, sort, housingScoreMap);
    const pagedRegions = sortedRegions.slice((page - 1) * size, page * size);

    return {
      keyword,
      total_count: sortedRegions.length,
      sort,
      regions: pagedRegions,
      page,
      size,
    };
  }

  private toRegionListItemResponseDto(row: RegionListRaw): RegionListItemResponseDto {
    return {
      region_code: row.region_code,
      region_name: row.region_name,
      sigungu_code: row.sigungu_code,
      sigungu_name: row.sigungu_name,
      admin_code: row.admin_code,
      admin_name: row.admin_name,
      center_lat: row.center_lat === null ? null : Number(row.center_lat),
      center_lng: row.center_lng === null ? null : Number(row.center_lng),
    };
  }

  async saveRecentRegionSearch(
    body: SaveRecentRegionSearchDto,
  ): Promise<RegionSearchMessageResponseDto> {
    const keyword = body.keyword.trim();

    if (!keyword) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_KEYWORD',
          message: '검색어를 입력해주세요.',
        },
      });
    }

    await this.assertSessionExists(body.session_id);
    await this.searchKeywordLogRepository.save({
      sessionId: body.session_id,
      keyword,
    });

    return {
      message: '최근 검색어가 저장되었습니다.',
    };
  }

  async findRecentRegionSearches(
    query: RecentRegionSearchQueryDto,
  ): Promise<RecentRegionSearchesResponseDto> {
    await this.assertSessionExists(query.session_id);

    const size = query.size ?? RECENT_SEARCH_DEFAULT_SIZE;
    const logs = await this.searchKeywordLogRepository.find({
      where: { sessionId: query.session_id },
      order: { createdAt: 'DESC' },
      take: size * 5,
    });
    const recentKeywords: RecentRegionSearchesResponseDto['recent_keywords'] = [];
    const seenKeywords = new Set<string>();

    for (const log of logs) {
      if (seenKeywords.has(log.keyword)) {
        continue;
      }

      seenKeywords.add(log.keyword);
      recentKeywords.push({
        keyword: log.keyword,
        searched_at: log.createdAt.toISOString(),
      });

      if (recentKeywords.length >= size) {
        break;
      }
    }

    return {
      recent_keywords: recentKeywords,
    };
  }

  async deleteRecentRegionSearch(
    body: DeleteRecentRegionSearchDto,
  ): Promise<RegionSearchMessageResponseDto> {
    await this.assertSessionExists(body.session_id);

    const keyword = body.keyword?.trim();
    await this.searchKeywordLogRepository.delete(
      keyword
        ? {
            sessionId: body.session_id,
            keyword,
          }
        : {
            sessionId: body.session_id,
          },
    );

    return {
      message: '최근 검색어가 삭제되었습니다.',
    };
  }

  private toSearchRegionItemResponseDto(
    row: SearchRegionRaw,
    matchedStations: MatchedStationResponseDto[],
    query: SearchRegionsQueryDto,
    targetStation: Station | null,
  ): SearchRegionItemResponseDto {
    const centerLat = row.center_lat === null ? null : Number(row.center_lat);
    const centerLng = row.center_lng === null ? null : Number(row.center_lng);

    return {
      region_code: row.region_code,
      region_name: row.region_name,
      sigungu_name: row.sigungu_name,
      short_summary: row.short_summary,
      center_lat: centerLat,
      center_lng: centerLng,
      average_monthly_rent: null,
      distance_km: this.calculateDistanceKm(query.lat, query.lng, centerLat, centerLng),
      target_station_distance_km: this.calculateDistanceKm(
        targetStation?.lat === null ? undefined : Number(targetStation?.lat),
        targetStation?.lng === null ? undefined : Number(targetStation?.lng),
        centerLat,
        centerLng,
      ),
      matched_stations: matchedStations,
    };
  }

  private async findMatchedStationsByKeyword(
    keyword: string,
  ): Promise<Map<string, MatchedStationResponseDto[]>> {
    const stations = await this.stationRepository.find();
    const normalizedKeyword = this.normalizeLineKeyword(keyword);
    const matchedStations = stations.filter((station) => {
      const stationNameMatched = station.stationName.includes(keyword);
      const lineMatched = station.lines.some(
        (line) => this.normalizeLineKeyword(line) === normalizedKeyword,
      );

      return stationNameMatched || lineMatched;
    });

    if (matchedStations.length === 0) {
      return new Map();
    }

    const stationMap = new Map(matchedStations.map((station) => [station.stationId, station]));
    const mappings = await this.stationRegionMappingRepository.find({
      where: { stationId: In(matchedStations.map((station) => station.stationId)) },
    });
    const result = new Map<string, MatchedStationResponseDto[]>();

    for (const mapping of mappings) {
      const station = stationMap.get(mapping.stationId);

      if (!station) {
        continue;
      }

      const regionStations = result.get(mapping.regionCode) ?? [];
      regionStations.push({
        station_id: station.stationId,
        station_name: station.stationName,
        lines: station.lines,
      });
      result.set(mapping.regionCode, regionStations);
    }

    return result;
  }

  private normalizeLineKeyword(keyword: string): string {
    return keyword.trim().replace(/호선$/g, '');
  }

  private validateSearchSort(sort: RegionSearchSort, query: SearchRegionsQueryDto): void {
    if (sort === 'distance' && (query.lat === undefined || query.lng === undefined)) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_SORT',
          message: '유효하지 않은 정렬 기준입니다.',
        },
      });
    }

    if (sort === 'target_station_distance' && !query.session_id) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_SORT',
          message: '유효하지 않은 정렬 기준입니다.',
        },
      });
    }
  }

  private sortSearchRegions(
    regions: SearchRegionItemResponseDto[],
    sort: RegionSearchSort,
    housingScoreMap: Map<string, number | null>,
  ): SearchRegionItemResponseDto[] {
    const sortedRegions = [...regions];

    if (sort === 'distance') {
      return sortedRegions.sort((a, b) =>
        this.compareNullableNumbers(a.distance_km, b.distance_km),
      );
    }

    if (sort === 'target_station_distance') {
      return sortedRegions.sort((a, b) =>
        this.compareNullableNumbers(a.target_station_distance_km, b.target_station_distance_km),
      );
    }

    if (sort === 'rent') {
      return sortedRegions.sort((a, b) =>
        this.compareNullableNumbers(
          housingScoreMap.get(b.region_code) ?? null,
          housingScoreMap.get(a.region_code) ?? null,
        ),
      );
    }

    return sortedRegions;
  }

  private compareNullableNumbers(a: number | null, b: number | null): number {
    if (a === null && b === null) {
      return 0;
    }

    if (a === null) {
      return 1;
    }

    if (b === null) {
      return -1;
    }

    return a - b;
  }

  private calculateDistanceKm(
    originLat: number | undefined,
    originLng: number | undefined,
    targetLat: number | null,
    targetLng: number | null,
  ): number | null {
    if (
      originLat === undefined ||
      originLng === undefined ||
      targetLat === null ||
      targetLng === null ||
      Number.isNaN(originLat) ||
      Number.isNaN(originLng) ||
      Number.isNaN(targetLat) ||
      Number.isNaN(targetLng)
    ) {
      return null;
    }

    const earthRadiusKm = 6371;
    const latDiff = this.toRadians(targetLat - originLat);
    const lngDiff = this.toRadians(targetLng - originLng);
    const originLatRadians = this.toRadians(originLat);
    const targetLatRadians = this.toRadians(targetLat);
    const haversine =
      Math.sin(latDiff / 2) ** 2 +
      Math.cos(originLatRadians) * Math.cos(targetLatRadians) * Math.sin(lngDiff / 2) ** 2;
    const distance = 2 * earthRadiusKm * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));

    return Math.round(distance * 10) / 10;
  }

  private toRadians(value: number): number {
    return (value * Math.PI) / 180;
  }

  private async findTargetStation(sessionId?: string): Promise<Station | null> {
    if (!sessionId) {
      return null;
    }

    const onboarding = await this.onboardingRepository.findOne({
      where: { sessionId },
    });

    if (!onboarding?.targetStationId) {
      return null;
    }

    return this.stationRepository.findOne({
      where: { stationId: onboarding.targetStationId },
    });
  }

  private async assertSessionExists(sessionId: string): Promise<void> {
    const exists = await this.sessionRepository.exists({
      where: { sessionId },
    });

    if (!exists) {
      throw new NotFoundException({
        error: {
          code: 'SESSION_NOT_FOUND',
          message: '세션 정보를 찾을 수 없습니다.',
        },
      });
    }
  }
}
