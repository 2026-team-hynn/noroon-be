import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, Repository } from 'typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Session } from '../sessions/entities/session.entity';
import { DEFAULT_TARGET_STATION_NAME } from '../stations/default-target-station.constant';
import { Station } from '../stations/entities/station.entity';
import { toSupportedStationLine, toSupportedStationLines } from '../stations/station-line.util';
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
import { RegionSnapshot } from './entities/region-snapshot.entity';
import { RegionSummary } from './entities/region-summary.entity';
import { ContractType, housingCost, resolveContractType } from '../common/housing-contract';
import { selectContractSnapshot } from '../common/contract-snapshot';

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
  data_version?: string;
  feature_version?: string;
  model_version?: string;
  base_score_percentile?: {
    direction: 'top' | 'bottom';
    percent: number;
  };
  noise_score?: number | null;
  safety_score?: number | null;
  convenience_score?: number | null;
  traffic_score?: number | null;
  base_score?: number | null;
}

interface AiRegionRecommendationItem {
  rank: number;
  region_code: string;
  region_name: string;
  sigungu_code?: string;
  sigungu_name?: string | null;
  base_score?: number | null;
  comparison_value?: number | null;
  difference?: number | null;
}

interface AiRegionRecommendationsResponse {
  region_code: string;
  region_name: string;
  feature_version?: string;
  recommendations: {
    score?: AiRegionRecommendationItem[];
    housing?: AiRegionRecommendationItem[];
    traffic?: AiRegionRecommendationItem[];
    commute_bus?: AiRegionRecommendationItem[];
  };
}

interface AiComparisonResponse {
  region_code: string;
  region_name: string;
  sigungu_code?: string;
  sigungu_name?: string | null;
  feature_version?: string | null;
  scores?: Partial<
    Record<
      'traffic' | 'convenience' | 'safety' | 'noise',
      {
        region_score?: number | null;
        sigungu_average_score?: number | null;
        seoul_average_score?: number | null;
      }
    >
  >;
}

interface AiHousingVisualizationResponse {
  region_code: string;
  region_name: string;
  data_period_start?: string;
  data_period_end?: string;
  housing?: {
    officetel?: {
      count: number;
      value: number | null;
    };
    rowhouse?: {
      count: number;
      value: number | null;
    };
    apartment?: {
      count: number;
      value: number | null;
    };
  };
  seoul_average?: {
    officetel?: number | null;
    rowhouse?: number | null;
    apartment?: number | null;
  };
}

interface AiPercentilesResponse {
  region_code: string;
  region_name: string;
  calculation_version?: string;
  metrics?: {
    category_key: string;
    metric_key: string;
    display_name: string;
    unit?: string | null;
    display_value?: number | string | null;
    comparison_value?: number | null;
    direction?: string | null;
    rank_order?: number | null;
    cohort_size?: number | null;
    top_percent?: number | null;
    percentile_label?: '상위' | '하위';
    display_percent?: number | null;
    data_version?: string | null;
  }[];
  categories?: {
    category_key: string;
    category_score?: number | null;
    rank_order?: number | null;
    cohort_size?: number | null;
    top_percent?: number | null;
    percentile_label?: '상위' | '하위';
    display_percent?: number | null;
    feature_version?: string | null;
  }[];
  traffic?: {
    available: boolean;
    message?: string | null;
  };
}

interface AiPopulationVisualizationResponse {
  region_code: string;
  region_name: string;
  data_version?: string;
  total?: number | null;
  domestic?: number | null;
  foreign?: number | null;
  domestic_ratio?: number | null;
  foreign_ratio?: number | null;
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
    top_percent?: number;
    percentile_label?: 'top' | 'bottom';
    display_percent?: number;
    direction?: 'top' | 'bottom';
    percent?: number;
  } | null;
  comparison?: {
    region_average?: number | null;
    sigungu_average?: number | null;
    sido_average?: number | null;
  };
  metrics?: {
    name?: string;
    metric_key?: string;
    display_name?: string;
    display_value?: number | string | null;
    top_percent?: number | null;
    percentile_label?: 'top' | 'bottom' | null;
    display_percent?: number | null;
    unit?: string | null;
    value?: number | string | null;
    percentile?: {
      top_percent?: number;
      percentile_label?: 'top' | 'bottom';
      display_percent?: number;
      direction?: 'top' | 'bottom';
      percent?: number;
    } | null;
    tooltip_key?: string | null;
    description?: string | null;
  }[];
  summary?: {
    description?: string | null;
    mentioned_metrics?: string[];
  };
  housing_cost_by_housing_type?: RegionAnalysisResponseDto['housing_cost_by_housing_type'];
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

    @InjectRepository(RegionSnapshot)
    private readonly regionSnapshotRepository: Repository<RegionSnapshot>,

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

  async findRegionDetail(
    regionCode: string,
    sessionId?: string,
    requestedContractType?: string,
  ): Promise<RegionDetailResponseDto> {
    if (sessionId) {
      await this.assertSessionExists(sessionId);
    }

    const contractType = await this.contractFor(sessionId, requestedContractType);
    const region = await this.findRegionOrThrow(regionCode);
    const summary = await this.regionSummaryRepository.findOne({
      where: { regionCode },
    });
    const [feature, similarRecommendations, housingVisualization] = await Promise.all([
      this.findAiFeature(regionCode),
      this.findAiRegionRecommendations(regionCode, contractType),
      this.findAiHousingVisualization(regionCode, contractType),
    ]);
    const nearbyStations = await this.findNearbyStations(region);
    const targetStation = await this.findTargetStation(sessionId);
    const commuteMinutes = this.calculateCommuteMinutes(region, targetStation);
    const rentByHousingType = this.toDetailRentByHousingType(housingVisualization);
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
      data_version:
        feature?.data_version ?? feature?.feature_version ?? summary?.featureVersion ?? null,
      score: scores.base_score,
      rank_percentile:
        this.toRankPercentile(feature?.base_score_percentile) ??
        (await this.findBaseScorePercentile(summary)),
      housing_cost: housingCost(contractType, this.calculateAverageMonthlyRent(rentByHousingType)),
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
      housing_cost_by_housing_type: rentByHousingType,
      nearby_stations: nearbyStations,
      similar_regions: await this.toSimilarGroups(
        similarRecommendations,
        targetStation,
        contractType,
      ),
    };
  }

  async findRegionAnalysis(
    regionCode: string,
    query: RegionAnalysisQueryDto,
  ): Promise<RegionAnalysisResponseDto> {
    const category = this.normalizeAnalysisCategory(query.category);
    const contractType = await this.contractFor(query.session_id, query.contract_type);
    const region = await this.findRegionOrThrow(regionCode);
    const summary = await this.regionSummaryRepository.findOne({
      where: { regionCode },
    });
    const aiAnalysis = await this.findAiAnalysis(regionCode, category, contractType);

    if (aiAnalysis) {
      return this.toRegionAnalysisResponseDto(region, aiAnalysis, contractType);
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
        mentioned_metrics: [],
      },
      housing_cost: category === 'housing' ? housingCost(contractType, null) : null,
      housing_cost_by_housing_type: this.defaultAnalysisRentByHousingType(category),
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

    const contractType = await this.contractFor(query.session_id, query.contract_type);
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
    const snapshots = await this.regionSnapshotRepository.find({
      where: { regionCode: In(rows.map((row) => row.region_code)) },
    });
    const snapshotMap = new Map(snapshots.map((snapshot) => [snapshot.regionCode, snapshot]));
    const regions = rows.map((row) =>
      this.toSearchRegionItemResponseDto(
        row,
        stationMatches.get(row.region_code) ?? [],
        query,
        targetStation,
        contractType,
        snapshotMap.get(row.region_code) ?? null,
      ),
    );
    const sortedRegions = this.sortSearchRegions(regions, sort);
    const pagedRegions = sortedRegions.slice((page - 1) * size, page * size);

    return {
      keyword,
      contract_type: contractType,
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
    contractType: ContractType,
    snapshot: RegionSnapshot | null,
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
      housing_cost: housingCost(contractType, this.averageHousingSnapshot(snapshot, contractType)),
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
        lines: toSupportedStationLines(station.lines),
      });
      result.set(mapping.regionCode, regionStations);
    }

    return result;
  }

  private normalizeLineKeyword(keyword: string): string {
    return toSupportedStationLine(keyword) ?? keyword.trim().replace(/호선$/g, '');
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

    if (sort === 'housing_cost') {
      return sortedRegions.sort((a, b) =>
        this.compareNullableNumbers(a.housing_cost.value, b.housing_cost.value),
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
      return this.findDefaultTargetStation();
    }

    const onboarding = await this.onboardingRepository.findOne({
      where: { sessionId },
    });

    if (!onboarding) {
      return this.findDefaultTargetStation();
    }

    if (!onboarding.targetStationId) {
      return this.findDefaultTargetStation();
    }

    return this.stationRepository.findOne({
      where: { stationId: onboarding.targetStationId },
    });
  }

  private findDefaultTargetStation(): Promise<Station | null> {
    return this.stationRepository.findOne({
      where: { stationName: DEFAULT_TARGET_STATION_NAME },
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
        lines: toSupportedStationLines(mapping.station.lines),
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
      top_percent: percentile.percent,
      percentile_label: percentile.direction,
      display_percent: Math.max(
        1,
        Math.min(
          50,
          Math.round(
            percentile.direction === 'bottom' ? 100 - percentile.percent : percentile.percent,
          ),
        ),
      ),
    };
  }

  private async findBaseScorePercentile(
    summary: RegionSummary | null,
  ): Promise<RegionDetailResponseDto['rank_percentile']> {
    if (summary?.baseScore === null || summary?.baseScore === undefined) return null;
    const peers = await this.regionSummaryRepository.find({
      select: ['baseScore'],
      where: { featureVersion: summary.featureVersion },
    });
    const scores = peers
      .map((peer) => Number(peer.baseScore))
      .filter((score) => Number.isFinite(score));
    if (scores.length === 0) return null;
    const rank = scores.filter((score) => score > Number(summary.baseScore)).length + 1;
    const topPercent = Math.round((rank * 10000) / scores.length) / 100;
    const label = topPercent <= 50 ? 'top' : 'bottom';
    const display =
      label === 'top' ? topPercent : ((scores.length - rank + 1) * 100) / scores.length;
    return {
      top_percent: topPercent,
      percentile_label: label,
      display_percent: Math.max(1, Math.min(50, Math.round(display))),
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
    recommendations: AiRegionRecommendationsResponse | null,
    targetStation: Station | null,
    contractType: ContractType,
  ): Promise<RegionDetailResponseDto['similar_regions']> {
    if (!recommendations) {
      return {
        score: [],
        housing_cost: [],
        traffic: [],
      };
    }

    const [score, housing, traffic] = await Promise.all([
      this.toSimilarRegionItems(
        recommendations.recommendations.score ?? [],
        targetStation,
        contractType,
      ),
      this.toSimilarRegionItems(
        recommendations.recommendations.housing ?? [],
        targetStation,
        contractType,
        true,
      ),
      this.toSimilarRegionItems(
        recommendations.recommendations.traffic ??
          recommendations.recommendations.commute_bus ??
          [],
        targetStation,
        contractType,
      ),
    ]);

    return {
      score,
      housing_cost: housing,
      traffic,
    };
  }

  private async toSimilarRegionItems(
    items: AiRegionRecommendationItem[],
    targetStation: Station | null,
    contractType: ContractType,
    useComparisonValueAsRent = false,
  ): Promise<RegionDetailResponseDto['similar_regions']['score']> {
    return Promise.all(
      items.slice(0, REGION_DETAIL_SIMILAR_TOP_K).map(async (item) => {
        const [region, summary, feature] = await Promise.all([
          this.regionRepository.findOne({
            where: {
              regionCode: item.region_code,
              sidoCode: SEOUL_SIDO_CODE,
            },
          }),
          this.regionSummaryRepository.findOne({
            where: {
              regionCode: item.region_code,
            },
          }),
          this.findAiFeature(item.region_code),
        ]);

        return {
          region_code: item.region_code,
          region_name: item.region_name,
          sigungu_name: item.sigungu_name ?? region?.sigunguName ?? null,
          score: this.toNullableFrontendScore(
            item.base_score ?? feature?.base_score ?? summary?.baseScore,
          ),
          housing_cost: housingCost(
            contractType,
            useComparisonValueAsRent ? (item.comparison_value ?? null) : null,
          ),
          commute_minutes: region ? this.calculateCommuteMinutes(region, targetStation) : null,
          scores: {
            traffic: this.toFrontendScore(feature?.traffic_score ?? summary?.trafficScore ?? 0),
            convenience: this.toFrontendScore(
              feature?.convenience_score ?? summary?.convenienceScore ?? 0,
            ),
            safety: this.toFrontendScore(feature?.safety_score ?? summary?.safetyScore ?? 0),
            noise: this.toFrontendScore(feature?.noise_score ?? summary?.noiseScore ?? 0),
          },
        };
      }),
    );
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
    contractType: ContractType,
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
        region_average:
          category === 'housing'
            ? this.toNullableNumber(analysis.comparison?.region_average ?? null)
            : this.toNullableFrontendScore(analysis.comparison?.region_average),
        sigungu_average:
          category === 'housing'
            ? this.toNullableNumber(analysis.comparison?.sigungu_average ?? null)
            : this.toNullableFrontendScore(analysis.comparison?.sigungu_average),
        sido_average:
          category === 'housing'
            ? this.toNullableNumber(analysis.comparison?.sido_average ?? null)
            : this.toNullableFrontendScore(analysis.comparison?.sido_average),
      },
      metrics: (analysis.metrics ?? []).map((metric) => ({
        metric_key: metric.metric_key ?? metric.tooltip_key ?? metric.name ?? 'unknown',
        display_name: metric.display_name ?? metric.name ?? metric.metric_key ?? '알 수 없음',
        unit: metric.unit ?? null,
        display_value: metric.display_value ?? metric.value ?? null,
        top_percent:
          metric.top_percent ?? this.toAnalysisPercentile(metric.percentile)?.top_percent ?? null,
        percentile_label:
          metric.percentile_label ??
          this.toAnalysisPercentile(metric.percentile)?.percentile_label ??
          null,
        display_percent:
          metric.display_percent ??
          this.toAnalysisPercentile(metric.percentile)?.display_percent ??
          null,
        percentile: this.toAnalysisPercentile(metric.percentile),
        tooltip_key: metric.tooltip_key ?? null,
        description: metric.description ?? null,
      })),
      summary: {
        description:
          analysis.summary?.description ??
          this.buildFallbackAnalysisSummary(region.regionName, category, score),
        mentioned_metrics: analysis.summary?.mentioned_metrics ?? [],
      },
      housing_cost:
        category === 'housing'
          ? housingCost(contractType, analysis.comparison?.region_average)
          : null,
      housing_cost_by_housing_type:
        category === 'housing'
          ? (analysis.housing_cost_by_housing_type ??
            this.defaultAnalysisRentByHousingType(category))
          : [],
      demographics:
        category === 'demographics' ? (analysis.demographics ?? this.emptyDemographics()) : null,
    };
  }

  private toAnalysisPercentile(
    percentile: AiAnalysisResponse['percentile'],
  ): RegionAnalysisResponseDto['percentile'] {
    if (!percentile) {
      return null;
    }

    const topPercent =
      percentile.top_percent ??
      (percentile.percent === undefined
        ? undefined
        : percentile.direction === 'bottom'
          ? 100 - percentile.percent
          : percentile.percent);
    if (topPercent === undefined) return null;
    const label =
      percentile.percentile_label ?? percentile.direction ?? (topPercent > 50 ? 'bottom' : 'top');
    return {
      top_percent: topPercent,
      percentile_label: label,
      display_percent:
        percentile.display_percent ??
        percentile.percent ??
        Math.max(1, Math.min(50, Math.round(label === 'bottom' ? 100 - topPercent : topPercent))),
    };
  }

  private toAiPercentile(
    value:
      | {
          top_percent?: number | null;
          percentile_label?: '상위' | '하위';
          display_percent?: number | null;
        }
      | null
      | undefined,
  ): AiAnalysisResponse['percentile'] {
    if (!value) return null;
    if (value.top_percent === null || value.top_percent === undefined) return null;
    return {
      top_percent: value.top_percent,
      percentile_label: value.percentile_label === '하위' ? 'bottom' : 'top',
      display_percent:
        value.display_percent ??
        Math.max(
          1,
          Math.min(
            50,
            Math.round(value.top_percent > 50 ? 100 - value.top_percent : value.top_percent),
          ),
        ),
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
      total: null,
      domestic: null,
      foreign: null,
      domestic_ratio: null,
      foreign_ratio: null,
      foreign_resident_ratio: null,
      single_household_ratio: null,
    };
  }

  private defaultAnalysisRentByHousingType(
    category: string,
  ): RegionAnalysisResponseDto['housing_cost_by_housing_type'] {
    if (category !== 'housing') {
      return [];
    }

    return DEFAULT_RENT_BY_HOUSING_TYPE.map((housingType) => ({
      housing_type: housingType,
      average_value: null,
      seoul_average_value: null,
    }));
  }

  private toDetailRentByHousingType(
    housingVisualization: AiHousingVisualizationResponse | null,
  ): RegionDetailResponseDto['housing_cost_by_housing_type'] {
    if (!housingVisualization) {
      return DEFAULT_RENT_BY_HOUSING_TYPE.map((housingType) => ({
        housing_type: housingType,
        average_value: null,
        seoul_average_value: null,
      }));
    }

    return [
      {
        housing_type: 'villa',
        average_value: housingVisualization.housing?.rowhouse?.value ?? null,
        seoul_average_value: housingVisualization.seoul_average?.rowhouse ?? null,
      },
      {
        housing_type: 'officetel',
        average_value: housingVisualization.housing?.officetel?.value ?? null,
        seoul_average_value: housingVisualization.seoul_average?.officetel ?? null,
      },
      {
        housing_type: 'apartment',
        average_value: housingVisualization.housing?.apartment?.value ?? null,
        seoul_average_value: housingVisualization.seoul_average?.apartment ?? null,
      },
    ];
  }

  private calculateAverageMonthlyRent(
    rentByHousingType: RegionDetailResponseDto['housing_cost_by_housing_type'],
  ): number | null {
    const rents = rentByHousingType
      .map((rent) => rent.average_value)
      .filter((rent): rent is number => rent !== null);

    if (rents.length === 0) {
      return null;
    }

    const averageRent = rents.reduce((sum, rent) => sum + rent, 0) / rents.length;

    return Math.round(averageRent * 100) / 100;
  }

  private calculateSeoulAverageMonthlyRent(
    rentByHousingType: RegionDetailResponseDto['housing_cost_by_housing_type'],
  ): number | null {
    const rents = rentByHousingType
      .map((rent) => rent.seoul_average_value)
      .filter((rent): rent is number => rent !== null);

    if (rents.length === 0) {
      return null;
    }

    const averageRent = rents.reduce((sum, rent) => sum + rent, 0) / rents.length;

    return Math.round(averageRent * 100) / 100;
  }

  private async findAiFeature(regionCode: string): Promise<AiFeatureResponse | null> {
    return this.findRegionSnapshotData<AiFeatureResponse>(regionCode, 'featureSnapshot');
  }

  private async findAiAnalysis(
    regionCode: string,
    category: string,
    contractType: ContractType,
  ): Promise<AiAnalysisResponse | null> {
    const analysisSnapshot = await this.findRegionSnapshotData<Record<string, AiAnalysisResponse>>(
      regionCode,
      'analysisSnapshot',
    );

    if (analysisSnapshot?.[category]) {
      return category === 'housing'
        ? (selectContractSnapshot(
            analysisSnapshot[category] as unknown as Record<string, unknown>,
            contractType,
          ) as unknown as AiAnalysisResponse | null)
        : analysisSnapshot[category];
    }

    if (category === 'housing') {
      return this.findAiHousingAnalysis(regionCode, contractType);
    }

    if (category === 'demographics') {
      return this.findAiPopulationAnalysis(regionCode);
    }

    return this.findAiComparisonAnalysis(regionCode, category);
  }

  private async findAiRegionRecommendations(
    regionCode: string,
    contractType: ContractType,
  ): Promise<AiRegionRecommendationsResponse | null> {
    const snapshot = await this.findRegionSnapshotData<Record<string, unknown>>(
      regionCode,
      'recommendationSnapshot',
    );
    return selectContractSnapshot(
      snapshot,
      contractType,
    ) as unknown as AiRegionRecommendationsResponse | null;
  }

  private async findAiComparisonAnalysis(
    regionCode: string,
    category: string,
  ): Promise<AiAnalysisResponse | null> {
    if (category === 'housing' || category === 'demographics') {
      return null;
    }

    const [comparison, percentiles] = await Promise.all([
      this.findAiComparison(regionCode),
      this.findAiPercentiles(regionCode),
    ]);

    if (!comparison && !percentiles) {
      return null;
    }

    const categoryPercentile = percentiles?.categories?.find(
      (item) => item.category_key === category,
    );
    const metrics = (percentiles?.metrics ?? [])
      .filter((metric) => metric.category_key === category)
      .map((metric) => ({
        name: metric.display_name,
        unit: metric.unit ?? null,
        value: metric.display_value ?? null,
        percentile: this.toAiPercentile(metric),
        tooltip_key: metric.metric_key,
        description: metric.direction ?? null,
      }));

    return {
      region_code: comparison?.region_code ?? percentiles?.region_code ?? regionCode,
      region_name: comparison?.region_name ?? percentiles?.region_name ?? '',
      sigungu_code: comparison?.sigungu_code,
      sigungu_name: comparison?.sigungu_name,
      sido_code: SEOUL_SIDO_CODE,
      sido_name: '서울특별시',
      category,
      data_version:
        percentiles?.calculation_version ??
        categoryPercentile?.feature_version ??
        comparison?.feature_version ??
        null,
      score:
        this.getComparisonScore(comparison, category, 'region') ??
        categoryPercentile?.category_score ??
        null,
      percentile: this.toAiPercentile(categoryPercentile),
      comparison: {
        region_average: this.getComparisonScore(comparison, category, 'region'),
        sigungu_average: this.getComparisonScore(comparison, category, 'sigungu'),
        sido_average: this.getComparisonScore(comparison, category, 'seoul'),
      },
      metrics,
      summary: {
        description: null,
      },
    };
  }

  private async findAiPopulationAnalysis(regionCode: string): Promise<AiAnalysisResponse | null> {
    const [populationVisualization, percentiles] = await Promise.all([
      this.findAiPopulationVisualization(regionCode),
      this.findAiPercentiles(regionCode),
    ]);

    if (!populationVisualization && !percentiles) {
      return null;
    }

    return {
      region_code: populationVisualization?.region_code ?? percentiles?.region_code ?? regionCode,
      region_name: populationVisualization?.region_name ?? percentiles?.region_name ?? '',
      sido_code: SEOUL_SIDO_CODE,
      sido_name: '서울특별시',
      category: 'demographics',
      data_version:
        populationVisualization?.data_version ?? percentiles?.calculation_version ?? null,
      score: null,
      percentile: null,
      comparison: {
        region_average: null,
        sigungu_average: null,
        sido_average: null,
      },
      metrics: [
        {
          name: '내국인 비율',
          unit: '%',
          value: populationVisualization?.domestic_ratio ?? null,
          tooltip_key: 'domestic_ratio',
        },
        {
          name: '외국인 비율',
          unit: '%',
          value: populationVisualization?.foreign_ratio ?? null,
          tooltip_key: 'foreign_ratio',
        },
        ...(percentiles?.metrics ?? [])
          .filter((metric) => metric.category_key === 'population')
          .map((metric) => ({
            name: metric.display_name,
            unit: metric.unit ?? null,
            value: metric.display_value ?? null,
            percentile: this.toAiPercentile(metric),
            tooltip_key: metric.metric_key,
            description: metric.direction ?? null,
          })),
      ],
      summary: {
        description: null,
      },
      demographics: {
        age_groups: [],
        total: populationVisualization?.total ?? null,
        domestic: populationVisualization?.domestic ?? null,
        foreign: populationVisualization?.foreign ?? null,
        domestic_ratio: populationVisualization?.domestic_ratio ?? null,
        foreign_ratio: populationVisualization?.foreign_ratio ?? null,
        foreign_resident_ratio: populationVisualization?.foreign_ratio ?? null,
        single_household_ratio: null,
      },
    };
  }

  private async findAiHousingAnalysis(
    regionCode: string,
    contractType: ContractType,
  ): Promise<AiAnalysisResponse | null> {
    const housingVisualization = await this.findAiHousingVisualization(regionCode, contractType);

    if (!housingVisualization) {
      return null;
    }

    const rentByHousingType = this.toDetailRentByHousingType(housingVisualization);

    return {
      region_code: housingVisualization.region_code,
      region_name: housingVisualization.region_name,
      sido_code: SEOUL_SIDO_CODE,
      sido_name: '서울특별시',
      category: 'housing',
      data_version:
        housingVisualization.data_period_start && housingVisualization.data_period_end
          ? `${housingVisualization.data_period_start}~${housingVisualization.data_period_end}`
          : null,
      score: null,
      comparison: {
        region_average: this.calculateAverageMonthlyRent(rentByHousingType),
        sigungu_average: null,
        sido_average: this.calculateSeoulAverageMonthlyRent(rentByHousingType),
      },
      metrics: [
        {
          name: `연립다세대 평균 ${contractType === 'jeonse' ? '전세금' : '월세'}`,
          unit: contractType === 'jeonse' ? '억원' : '만원/월',
          value: housingVisualization.housing?.rowhouse?.value ?? null,
        },
        {
          name: `오피스텔 평균 ${contractType === 'jeonse' ? '전세금' : '월세'}`,
          unit: contractType === 'jeonse' ? '억원' : '만원/월',
          value: housingVisualization.housing?.officetel?.value ?? null,
        },
        {
          name: `아파트 평균 ${contractType === 'jeonse' ? '전세금' : '월세'}`,
          unit: contractType === 'jeonse' ? '억원' : '만원/월',
          value: housingVisualization.housing?.apartment?.value ?? null,
        },
      ],
      summary: {
        description: null,
      },
      housing_cost_by_housing_type: rentByHousingType,
    };
  }

  private async findAiComparison(regionCode: string): Promise<AiComparisonResponse | null> {
    return this.findRegionSnapshotData<AiComparisonResponse>(regionCode, 'comparisonSnapshot');
  }

  private getComparisonScore(
    comparison: AiComparisonResponse | null | undefined,
    category: string,
    scope: 'region' | 'sigungu' | 'seoul',
  ): number | null {
    const detailScoreKeyMap = {
      region: 'region_score',
      sigungu: 'sigungu_average_score',
      seoul: 'seoul_average_score',
    } as const;

    return (
      comparison?.scores?.[category as 'traffic' | 'convenience' | 'safety' | 'noise']?.[
        detailScoreKeyMap[scope]
      ] ?? null
    );
  }

  private async findAiHousingVisualization(
    regionCode: string,
    contractType: ContractType,
  ): Promise<AiHousingVisualizationResponse | null> {
    const snapshot = await this.findRegionSnapshotData<Record<string, unknown>>(
      regionCode,
      'housingSnapshot',
    );
    return selectContractSnapshot(
      snapshot,
      contractType,
    ) as unknown as AiHousingVisualizationResponse | null;
  }

  private async findAiPercentiles(regionCode: string): Promise<AiPercentilesResponse | null> {
    return this.findRegionSnapshotData<AiPercentilesResponse>(regionCode, 'percentileSnapshot');
  }

  private async findAiPopulationVisualization(
    regionCode: string,
  ): Promise<AiPopulationVisualizationResponse | null> {
    return this.findRegionSnapshotData<AiPopulationVisualizationResponse>(
      regionCode,
      'populationSnapshot',
    );
  }

  private async findRegionSnapshotData<T>(
    regionCode: string,
    key: keyof Pick<
      RegionSnapshot,
      | 'featureSnapshot'
      | 'comparisonSnapshot'
      | 'percentileSnapshot'
      | 'housingSnapshot'
      | 'populationSnapshot'
      | 'recommendationSnapshot'
      | 'analysisSnapshot'
    >,
  ): Promise<T | null> {
    const snapshot = await this.regionSnapshotRepository.findOne({
      where: { regionCode },
      select: [key],
    });
    const value = snapshot?.[key] ?? null;

    return value as T | null;
  }

  private async contractFor(sessionId?: string, requested?: string): Promise<ContractType> {
    if (!sessionId) return resolveContractType(null, requested);
    await this.assertSessionExists(sessionId);
    const onboarding = await this.onboardingRepository.findOne({ where: { sessionId } });
    return resolveContractType(onboarding?.contractType ?? null, requested);
  }

  private averageHousingSnapshot(
    snapshot: RegionSnapshot | null,
    contractType: ContractType,
  ): number | null {
    const housing = selectContractSnapshot(
      snapshot?.housingSnapshot,
      contractType,
    ) as AiHousingVisualizationResponse | null;
    return this.calculateAverageMonthlyRent(this.toDetailRentByHousingType(housing));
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
