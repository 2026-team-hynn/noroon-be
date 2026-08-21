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
  RegionAnalysisResponseDto,
  RegionDetailResponseDto,
  RegionListItemResponseDto,
  RegionSearchClickMessageResponseDto,
  RegionSearchMessageResponseDto,
  RegionsResponseDto,
  SearchRegionItemResponseDto,
  SearchRegionsResponseDto,
  TrendingRegionsResponseDto,
} from './dto/region-response.dto';
import {
  RecentRegionSearchQueryDto,
  RegionAnalysisCategory,
  RegionAnalysisQueryDto,
  RegionSearchSort,
  RegionsQueryDto,
  SearchRegionsQueryDto,
  TrendingRegionPeriod,
  TrendingRegionsQueryDto,
} from './dto/region-query.dto';
import { SaveRegionSearchClickDto } from './dto/region-search-click.dto';
import { SearchKeywordLog } from './entities/search-keyword-log.entity';
import { StationRegionMapping } from './entities/station-region-mapping.entity';
import { Region } from './entities/region.entity';
import { RegionMapping } from './entities/region-mapping.entity';
import { RegionSearchClickLog } from './entities/region-search-click-log.entity';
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
  short_summary: string | null;
}

interface TrendingRegionRaw {
  region_code: string;
  region_name: string;
  sigungu_code: string;
  sigungu_name: string | null;
  center_lat: number | string | null;
  center_lng: number | string | null;
  search_count: string | number;
}

interface AiFeatureResponse {
  region_code: string;
  region_name: string;
  data_version: string;
  base_score_percentile?: {
    direction: 'top' | 'bottom';
    percent: number;
  };
  noise_score: number;
  safety_score: number;
  convenience_score: number;
  traffic_score: number;
  base_score: number;
}

interface AiSimilarResponse {
  region_code: string;
  region_name: string;
  similar_regions: {
    rank: number;
    region_code: string;
    region_name: string;
    similarity_score: number;
  }[];
}

interface AiAnalysisResponse {
  region_code: string;
  region_name: string;
  sigungu_code?: string;
  sigungu_name?: string | null;
  sido_code?: string | null;
  sido_name?: string | null;
  category: string;
  data_version?: string | null;
  score?: number | null;
  percentile?: {
    direction: 'top' | 'bottom';
    percent: number;
  } | null;
  comparison?: {
    region_average?: number | null;
    sigungu_average?: number | null;
    sido_average?: number | null;
  };
  metrics?: {
    name: string;
    unit?: string | null;
    value?: number | string | null;
    percentile?: {
      direction: 'top' | 'bottom';
      percent: number;
    } | null;
    tooltip_key?: string | null;
    description?: string | null;
  }[];
  summary?: {
    description?: string | null;
  };
  rent_by_housing_type?: RegionAnalysisResponseDto['rent_by_housing_type'];
  demographics?: RegionAnalysisResponseDto['demographics'];
}

const SEOUL_SIDO_CODE = '11';
const DEFAULT_PAGE = 1;
const DEFAULT_SIZE = 20;
const RECENT_SEARCH_DEFAULT_SIZE = 10;
const TRENDING_REGION_DEFAULT_SIZE = 10;
const REGION_DETAIL_SIMILAR_TOP_K = 3;
const DEFAULT_RENT_BY_HOUSING_TYPE = ['villa', 'officetel', 'apartment'] as const;

@Injectable()
export class RegionService {
  constructor(
    @InjectRepository(Region)
    private readonly regionRepository: Repository<Region>,

    @InjectRepository(RegionMapping)
    private readonly regionMappingRepository: Repository<RegionMapping>,

    @InjectRepository(RegionSummary)
    private readonly regionSummaryRepository: Repository<RegionSummary>,

    @InjectRepository(SearchKeywordLog)
    private readonly searchKeywordLogRepository: Repository<SearchKeywordLog>,

    @InjectRepository(RegionSearchClickLog)
    private readonly regionSearchClickLogRepository: Repository<RegionSearchClickLog>,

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
          message: '해당 지역을 찾을 수 없습니다.',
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

  async findRegionDetail(regionCode: string, sessionId?: string): Promise<RegionDetailResponseDto> {
    if (sessionId) {
      await this.assertSessionExists(sessionId);
    }

    const region = await this.findRegionOrThrow(regionCode);
    const summary = await this.regionSummaryRepository.findOne({
      where: { regionCode },
    });
    const feature = await this.findAiFeature(regionCode);
    const similar = await this.findAiSimilarRegions(regionCode);
    const nearbyStations = await this.findNearbyStations(region);
    const targetStation = await this.findTargetStation(sessionId);
    const commuteMinutes = this.calculateCommuteMinutes(region, targetStation);
    const scores = {
      noise: this.toFrontendScore(feature?.noise_score ?? summary?.noiseScore ?? 0),
      safety: this.toFrontendScore(feature?.safety_score ?? summary?.safetyScore ?? 0),
      convenience: this.toFrontendScore(
        feature?.convenience_score ?? summary?.convenienceScore ?? 0,
      ),
      traffic: this.toFrontendScore(feature?.traffic_score ?? summary?.trafficScore ?? 0),
      base_score: this.toFrontendScore(feature?.base_score ?? summary?.baseScore ?? 0),
    };

    return {
      region_code: region.regionCode,
      region_name: region.regionName,
      sido_code: region.sidoCode,
      sido_name: region.sidoName,
      sigungu_code: region.sigunguCode,
      sigungu_name: region.sigunguName,
      center_lat: this.toNullableNumber(region.centerLat),
      center_lng: this.toNullableNumber(region.centerLng),
      data_version: feature?.data_version ?? summary?.featureVersion ?? null,
      score: scores.base_score,
      rank_percentile: this.toRankPercentile(feature?.base_score_percentile),
      average_monthly_rent: null,
      commute: {
        target_station_id: targetStation?.stationId ?? null,
        target_station_name: targetStation?.stationName ?? null,
        minutes: commuteMinutes,
      },
      summary: {
        short_summary: summary?.summary ?? null,
        summary_text: summary?.summary ?? null,
      },
      scores,
      top_features: this.findTopFeatures(scores),
      rent_by_housing_type: DEFAULT_RENT_BY_HOUSING_TYPE.map((housingType) => ({
        housing_type: housingType,
        average_monthly_rent: null,
        seoul_average_monthly_rent: null,
      })),
      nearby_stations: nearbyStations,
      similar_regions: await this.toSimilarGroups(similar, targetStation),
    };
  }

  async findRegionAnalysis(
    regionCode: string,
    query: RegionAnalysisQueryDto,
  ): Promise<RegionAnalysisResponseDto> {
    const category = this.normalizeAnalysisCategory(query.category);
    const region = await this.findRegionOrThrow(regionCode);
    const summary = await this.regionSummaryRepository.findOne({
      where: { regionCode },
    });
    const aiAnalysis = await this.findAiAnalysis(regionCode, category);

    if (aiAnalysis) {
      return this.toRegionAnalysisResponseDto(region, aiAnalysis);
    }

    const score = this.findSummaryCategoryScore(summary, category);

    return {
      region_code: region.regionCode,
      region_name: region.regionName,
      sido_code: region.sidoCode,
      sido_name: region.sidoName,
      sigungu_code: region.sigunguCode,
      sigungu_name: region.sigunguName,
      category,
      data_version: summary?.featureVersion ?? null,
      score,
      percentile: null,
      comparison: {
        region_average: score,
        sigungu_average: null,
        sido_average: null,
      },
      metrics: [],
      summary: {
        description: this.buildFallbackAnalysisSummary(region.regionName, category, score),
      },
      rent_by_housing_type: this.defaultAnalysisRentByHousingType(category),
      demographics: category === 'demographics' ? this.emptyDemographics() : null,
    };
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
    const sortedRegions = this.sortSearchRegions(regions, sort);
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

  async saveRegionSearchClick(
    body: SaveRegionSearchClickDto,
  ): Promise<RegionSearchClickMessageResponseDto> {
    const region = await this.findRegionOrThrow(body.region_code);

    if (body.session_id) {
      await this.assertSessionExists(body.session_id);
    }

    await this.regionSearchClickLogRepository.save({
      sessionId: body.session_id ?? null,
      keyword: body.keyword?.trim() || null,
      regionCode: region.regionCode,
    });

    return {
      message: '지역 검색 클릭 로그가 저장되었습니다.',
    };
  }

  async findTrendingRegions(query: TrendingRegionsQueryDto): Promise<TrendingRegionsResponseDto> {
    const period = query.period ?? 'weekly';
    const size = query.size ?? TRENDING_REGION_DEFAULT_SIZE;
    const startDate = this.getTrendingStartDate(period);
    const queryBuilder = this.regionSearchClickLogRepository
      .createQueryBuilder('click')
      .innerJoin(Region, 'region', 'region.region_code = click.region_code')
      .select('region.region_code', 'region_code')
      .addSelect('region.region_name', 'region_name')
      .addSelect('region.sigungu_code', 'sigungu_code')
      .addSelect('region.sigungu_name', 'sigungu_name')
      .addSelect('region.center_lat', 'center_lat')
      .addSelect('region.center_lng', 'center_lng')
      .addSelect('COUNT(click.id)', 'search_count')
      .where('click.created_at >= :startDate', { startDate })
      .andWhere('region.sido_code = :sidoCode', {
        sidoCode: query.sido_code ?? SEOUL_SIDO_CODE,
      })
      .groupBy('region.region_code')
      .addGroupBy('region.region_name')
      .addGroupBy('region.sigungu_code')
      .addGroupBy('region.sigungu_name')
      .addGroupBy('region.center_lat')
      .addGroupBy('region.center_lng')
      .orderBy('search_count', 'DESC')
      .addOrderBy('region.region_name', 'ASC')
      .limit(size);

    if (query.sigungu_code) {
      queryBuilder.andWhere('region.sigungu_code = :sigunguCode', {
        sigunguCode: query.sigungu_code,
      });
    }

    const rows = await queryBuilder.getRawMany<TrendingRegionRaw>();

    return {
      period,
      size,
      regions: rows.map((row, index) => this.toTrendingRegionItemResponseDto(row, index, query)),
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

  private toTrendingRegionItemResponseDto(
    row: TrendingRegionRaw,
    index: number,
    query: TrendingRegionsQueryDto,
  ): TrendingRegionsResponseDto['regions'][number] {
    const centerLat = row.center_lat === null ? null : Number(row.center_lat);
    const centerLng = row.center_lng === null ? null : Number(row.center_lng);

    return {
      rank: index + 1,
      region_code: row.region_code,
      region_name: row.region_name,
      sigungu_code: row.sigungu_code,
      sigungu_name: row.sigungu_name,
      search_count: Number(row.search_count),
      distance_km: this.calculateDistanceKm(query.lat, query.lng, centerLat, centerLng),
    };
  }

  private getTrendingStartDate(period: TrendingRegionPeriod): Date {
    const startDate = new Date();

    if (period === 'daily') {
      startDate.setDate(startDate.getDate() - 1);
      return startDate;
    }

    if (period === 'monthly') {
      startDate.setMonth(startDate.getMonth() - 1);
      return startDate;
    }

    startDate.setDate(startDate.getDate() - 7);
    return startDate;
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

  private async findRegionOrThrow(regionCode: string): Promise<Region> {
    const region = await this.regionRepository.findOne({
      where: {
        regionCode,
        sidoCode: SEOUL_SIDO_CODE,
      },
    });

    if (!region) {
      throw new NotFoundException({
        error: {
          code: 'REGION_NOT_FOUND',
          message: '해당 지역을 찾을 수 없습니다.',
        },
      });
    }

    return region;
  }

  private async findNearbyStations(
    region: Region,
  ): Promise<RegionDetailResponseDto['nearby_stations']> {
    const mappings = await this.stationRegionMappingRepository.find({
      where: { regionCode: region.regionCode },
      relations: ['station'],
    });
    const centerLat = this.toNullableNumber(region.centerLat);
    const centerLng = this.toNullableNumber(region.centerLng);

    return mappings
      .map((mapping) => ({
        station_id: mapping.station.stationId,
        station_name: mapping.station.stationName,
        lines: mapping.station.lines,
        distance_km: this.calculateDistanceKm(
          centerLat ?? undefined,
          centerLng ?? undefined,
          this.toNullableNumber(mapping.station.lat),
          this.toNullableNumber(mapping.station.lng),
        ),
      }))
      .sort((a, b) => this.compareNullableNumbers(a.distance_km, b.distance_km));
  }

  private calculateCommuteMinutes(region: Region, targetStation: Station | null): number | null {
    if (!targetStation) {
      return null;
    }

    const distanceKm = this.calculateDistanceKm(
      this.toNullableNumber(region.centerLat) ?? undefined,
      this.toNullableNumber(region.centerLng) ?? undefined,
      this.toNullableNumber(targetStation.lat),
      this.toNullableNumber(targetStation.lng),
    );

    if (distanceKm === null) {
      return null;
    }

    return Math.ceil(distanceKm * 3 + 12);
  }

  private toFrontendScore(value: number | string | null | undefined): number {
    const numberValue = this.toNullableNumber(value ?? null) ?? 0;
    const normalizedValue = numberValue <= 1 ? numberValue * 100 : numberValue;

    return Math.round(normalizedValue);
  }

  private toRankPercentile(
    percentile: AiFeatureResponse['base_score_percentile'] | undefined,
  ): RegionDetailResponseDto['rank_percentile'] {
    if (!percentile) {
      return null;
    }

    return {
      direction: percentile.direction,
      percent: this.toFrontendScore(percentile.percent),
    };
  }

  private findTopFeatures(scores: RegionDetailResponseDto['scores']): string[] {
    return Object.entries(scores)
      .filter(([key]) => key !== 'base_score')
      .sort(([, a], [, b]) => b - a)
      .slice(0, 2)
      .map(([key]) => key);
  }

  private async toSimilarGroups(
    similar: AiSimilarResponse | null,
    targetStation: Station | null,
  ): Promise<RegionDetailResponseDto['similar_regions']> {
    if (!similar) {
      return {
        score: [],
        rent: [],
        traffic: [],
      };
    }

    const score = await Promise.all(
      similar.similar_regions.map(async (similarRegion) => {
        const [region, summary] = await Promise.all([
          this.regionRepository.findOne({
            where: {
              regionCode: similarRegion.region_code,
              sidoCode: SEOUL_SIDO_CODE,
            },
          }),
          this.regionSummaryRepository.findOne({
            where: {
              regionCode: similarRegion.region_code,
            },
          }),
        ]);

        return {
          region_code: similarRegion.region_code,
          region_name: similarRegion.region_name,
          sigungu_name: region?.sigunguName ?? null,
          score: summary ? this.toFrontendScore(summary.baseScore) : null,
          average_monthly_rent: null,
          commute_minutes: region ? this.calculateCommuteMinutes(region, targetStation) : null,
          scores: {
            traffic: this.toFrontendScore(summary?.trafficScore ?? 0),
            convenience: this.toFrontendScore(summary?.convenienceScore ?? 0),
            safety: this.toFrontendScore(summary?.safetyScore ?? 0),
            noise: this.toFrontendScore(summary?.noiseScore ?? 0),
          },
        };
      }),
    );

    return {
      score,
      rent: [],
      traffic: [],
    };
  }

  private normalizeAnalysisCategory(category: RegionAnalysisCategory): string {
    return category;
  }

  private findSummaryCategoryScore(summary: RegionSummary | null, category: string): number | null {
    if (!summary || category === 'demographics') {
      return null;
    }

    const scoreMap: Record<string, number | null> = {
      traffic: summary.trafficScore,
      convenience: summary.convenienceScore,
      safety: summary.safetyScore,
      noise: summary.noiseScore,
    };

    const score = scoreMap[category] ?? null;

    return score === null ? null : this.toFrontendScore(score);
  }

  private toRegionAnalysisResponseDto(
    region: Region,
    analysis: AiAnalysisResponse,
  ): RegionAnalysisResponseDto {
    const category = this.normalizeAnalysisCategory(analysis.category as RegionAnalysisCategory);
    const score = category === 'demographics' ? null : this.toNullableFrontendScore(analysis.score);

    return {
      region_code: region.regionCode,
      region_name: region.regionName,
      sido_code: analysis.sido_code ?? region.sidoCode,
      sido_name: analysis.sido_name ?? region.sidoName,
      sigungu_code: analysis.sigungu_code ?? region.sigunguCode,
      sigungu_name: analysis.sigungu_name ?? region.sigunguName,
      category,
      data_version: analysis.data_version ?? null,
      score,
      percentile: this.toAnalysisPercentile(analysis.percentile),
      comparison: {
        region_average: this.toNullableFrontendScore(analysis.comparison?.region_average),
        sigungu_average: this.toNullableFrontendScore(analysis.comparison?.sigungu_average),
        sido_average: this.toNullableFrontendScore(analysis.comparison?.sido_average),
      },
      metrics: (analysis.metrics ?? []).map((metric) => ({
        name: metric.name,
        unit: metric.unit ?? null,
        value: metric.value ?? null,
        percentile: this.toAnalysisPercentile(metric.percentile),
        tooltip_key: metric.tooltip_key ?? null,
        description: metric.description ?? null,
      })),
      summary: {
        description: analysis.summary?.description ?? null,
      },
      rent_by_housing_type:
        category === 'housing'
          ? (analysis.rent_by_housing_type ?? this.defaultAnalysisRentByHousingType(category))
          : [],
      demographics:
        category === 'demographics' ? (analysis.demographics ?? this.emptyDemographics()) : null,
    };
  }

  private toAnalysisPercentile(
    percentile:
      | {
          direction: 'top' | 'bottom';
          percent: number;
        }
      | null
      | undefined,
  ): RegionAnalysisResponseDto['percentile'] {
    if (!percentile) {
      return null;
    }

    return {
      direction: percentile.direction,
      percent: this.toFrontendScore(percentile.percent),
    };
  }

  private toNullableFrontendScore(value: number | string | null | undefined): number | null {
    if (value === null || value === undefined) {
      return null;
    }

    return this.toFrontendScore(value);
  }

  private buildFallbackAnalysisSummary(
    regionName: string,
    category: string,
    score: number | null,
  ): string | null {
    if (category === 'demographics') {
      return `${regionName}의 인구특성 데이터는 추후 AI/ML 분석 데이터와 연동됩니다.`;
    }

    if (score === null) {
      return null;
    }

    return `${regionName}의 ${this.toAnalysisCategoryLabel(category)} 점수는 ${score}점입니다.`;
  }

  private toAnalysisCategoryLabel(category: string): string {
    const labels: Record<string, string> = {
      housing: '주거비',
      traffic: '교통',
      convenience: '생활편의',
      safety: '안전',
      noise: '소음',
      demographics: '인구특성',
    };

    return labels[category] ?? category;
  }

  private emptyDemographics(): RegionAnalysisResponseDto['demographics'] {
    return {
      age_groups: [],
      foreign_resident_ratio: null,
      single_household_ratio: null,
    };
  }

  private defaultAnalysisRentByHousingType(
    category: string,
  ): RegionAnalysisResponseDto['rent_by_housing_type'] {
    if (category !== 'housing') {
      return [];
    }

    return DEFAULT_RENT_BY_HOUSING_TYPE.map((housingType) => ({
      housing_type: housingType,
      average_monthly_rent: null,
      seoul_average_monthly_rent: null,
    }));
  }

  private async findAiFeature(regionCode: string): Promise<AiFeatureResponse | null> {
    const aiServerBaseUrl = process.env.AI_SERVER_BASE_URL?.replace(/\/$/g, '');

    if (!aiServerBaseUrl) {
      return null;
    }

    const response = await fetch(`${aiServerBaseUrl}/regions/${regionCode}/features`);

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as AiFeatureResponse;
  }

  private async findAiAnalysis(
    regionCode: string,
    category: string,
  ): Promise<AiAnalysisResponse | null> {
    const aiServerBaseUrl = process.env.AI_SERVER_BASE_URL?.replace(/\/$/g, '');

    if (!aiServerBaseUrl) {
      return null;
    }

    const url = new URL(`${aiServerBaseUrl}/regions/${regionCode}/analysis`);
    url.searchParams.set('category', category);
    const response = await fetch(url);

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as AiAnalysisResponse;
  }

  private async findAiSimilarRegions(regionCode: string): Promise<AiSimilarResponse | null> {
    const aiServerBaseUrl = process.env.AI_SERVER_BASE_URL?.replace(/\/$/g, '');

    if (!aiServerBaseUrl) {
      return null;
    }

    const url = new URL(`${aiServerBaseUrl}/regions/${regionCode}/similar`);
    url.searchParams.set('top_k', String(REGION_DETAIL_SIMILAR_TOP_K));
    const response = await fetch(url);

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as AiSimilarResponse;
  }

  private toNullableNumber(value: number | string | null): number | null {
    if (value === null) {
      return null;
    }

    const numberValue = Number(value);

    return Number.isNaN(numberValue) ? null : numberValue;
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
