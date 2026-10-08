import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { averageHousingValue, selectContractSnapshot } from '../common/contract-snapshot';
import { ContractType, housingCost, resolveContractType } from '../common/housing-contract';
import { RegionSnapshot } from '../region/entities/region-snapshot.entity';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Region } from '../region/entities/region.entity';
import { RegionSummary } from '../region/entities/region-summary.entity';
import { StationRegionMapping } from '../region/entities/station-region-mapping.entity';
import { Session } from '../sessions/entities/session.entity';
import { DEFAULT_TARGET_STATION_NAME } from '../stations/default-target-station.constant';
import { Station } from '../stations/entities/station.entity';
import { toSupportedStationLine } from '../stations/station-line.util';
import { RankingCategory, RankingsQueryDto, RankingSort } from './dto/rankings-query.dto';
import { RankingItemResponseDto, RankingsResponseDto } from './dto/rankings-response.dto';

const SEOUL_SIDO_CODE = '11';
const DEFAULT_PAGE = 1;
const DEFAULT_SIZE = 20;
const SUBWAY_LINE_KEYWORD_REGEX = /^0?(\d+)\s*호?선?$/;

type RankingRow = {
  region_code: string;
  region_name: string;
  sigungu_name: string | null;
  sido_code: string | null;
  sigungu_code: string;
  center_lat: string | null;
  center_lng: string | null;
  noise_score: number;
  safety_score: number;
  convenience_score: number;
  traffic_score: number;
  base_score: number;
};

type SubwayLineContext = {
  filterRegionCodes: string[] | null;
  linesByRegionCode: Map<string, string[]>;
  filterLine: string | null;
};

@Injectable()
export class RankingsService {
  constructor(
    @InjectRepository(RegionSummary)
    private readonly regionSummaryRepository: Repository<RegionSummary>,

    @InjectRepository(Session)
    private readonly sessionRepository: Repository<Session>,

    @InjectRepository(Onboarding)
    private readonly onboardingRepository: Repository<Onboarding>,

    @InjectRepository(Station)
    private readonly stationRepository: Repository<Station>,

    @InjectRepository(StationRegionMapping)
    private readonly stationRegionMappingRepository: Repository<StationRegionMapping>,
    @InjectRepository(RegionSnapshot)
    private readonly snapshotRepository: Repository<RegionSnapshot>,
  ) {}

  async findRankings(query: RankingsQueryDto): Promise<RankingsResponseDto> {
    const category = query.category ?? 'overall';
    const sort = query.sort ?? 'overall';
    const page = query.page ?? DEFAULT_PAGE;
    const size = query.size ?? DEFAULT_SIZE;

    this.validateCategory(category);
    this.validateSort(sort);

    if (query.session_id) {
      await this.assertSessionExists(query.session_id);
    }
    const onboarding = query.session_id
      ? await this.onboardingRepository.findOne({ where: { sessionId: query.session_id } })
      : null;
    const contractType = resolveContractType(onboarding?.contractType, query.contract_type);

    const [targetStation, subwayLineContext, rows] = await Promise.all([
      this.findTargetStation(query.session_id),
      this.findSubwayLineContext(query),
      this.findRankingRows(query),
    ]);
    const subwayRegionCodeSet = subwayLineContext.filterRegionCodes
      ? new Set(subwayLineContext.filterRegionCodes)
      : null;
    const snapshots = rows.length
      ? await this.snapshotRepository.find({
          where: { regionCode: In(rows.map((row) => row.region_code)) },
        })
      : [];
    const snapshotMap = new Map(snapshots.map((snapshot) => [snapshot.regionCode, snapshot]));
    const rankings = rows
      .filter((row) => !subwayRegionCodeSet || subwayRegionCodeSet.has(row.region_code))
      .map((row) =>
        this.toRankingItem(
          row,
          category,
          targetStation,
          query,
          subwayLineContext.linesByRegionCode.get(row.region_code) ?? [],
          subwayLineContext.filterLine,
          contractType,
          snapshotMap.get(row.region_code) ?? null,
        ),
      )
      .sort((a, b) => this.compareRankingItems(a, b, sort))
      .map((item, index) => ({
        ...item,
        rank: index + 1,
      }));
    const totalCount = rankings.length;
    const offset = (page - 1) * size;

    return {
      category,
      contract_type: contractType,
      keyword: query.keyword?.trim() || null,
      page,
      size,
      total_count: totalCount,
      rankings: rankings.slice(offset, offset + size).map((item) => ({
        rank: item.rank,
        region_code: item.region_code,
        region_name: item.region_name,
        sigungu_name: item.sigungu_name,
        sigungu_code: item.sigungu_code,
        score: item.score,
        housing_cost: item.housing_cost,
        commute_minutes: item.commute_minutes,
        scores: item.scores,
        matched_subway_lines: item.matched_subway_lines,
      })),
    };
  }

  private validateCategory(category: string): asserts category is RankingCategory {
    const categories = ['safety', 'traffic', 'convenience', 'noise', 'overall'];

    if (!categories.includes(category)) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_CATEGORY',
          message: '유효하지 않은 카테고리입니다.',
        },
      });
    }
  }

  private validateSort(sort: string): asserts sort is RankingSort {
    const sorts = ['overall', 'housing_cost', 'commute', 'current_location'];

    if (!sorts.includes(sort)) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_SORT',
          message: '유효하지 않은 정렬 기준입니다.',
        },
      });
    }
  }

  private findRankingRows(query: RankingsQueryDto): Promise<RankingRow[]> {
    const queryBuilder = this.regionSummaryRepository
      .createQueryBuilder('summary')
      .innerJoin(Region, 'region', 'region.region_code = summary.region_code')
      .select('region.region_code', 'region_code')
      .addSelect('region.region_name', 'region_name')
      .addSelect('region.sigungu_name', 'sigungu_name')
      .addSelect('region.sido_code', 'sido_code')
      .addSelect('region.sigungu_code', 'sigungu_code')
      .addSelect('region.center_lat', 'center_lat')
      .addSelect('region.center_lng', 'center_lng')
      .addSelect('summary.noise_score', 'noise_score')
      .addSelect('summary.safety_score', 'safety_score')
      .addSelect('summary.convenience_score', 'convenience_score')
      .addSelect('summary.traffic_score', 'traffic_score')
      .addSelect('summary.base_score', 'base_score')
      .where('region.sido_code = :seoulSidoCode', { seoulSidoCode: SEOUL_SIDO_CODE });

    if (query.sido_code) {
      queryBuilder.andWhere('region.sido_code = :sidoCode', { sidoCode: query.sido_code });
    }

    if (query.sigungu_code) {
      queryBuilder.andWhere('region.sigungu_code = :sigunguCode', {
        sigunguCode: query.sigungu_code,
      });
    }

    const keyword = query.keyword?.trim();
    const keywordSubwayLine = this.parseSubwayLineKeyword(keyword);
    if (keyword && !query.sigungu_code && !keywordSubwayLine) {
      queryBuilder.andWhere('region.sigungu_name LIKE :keyword', {
        keyword: `%${keyword}%`,
      });
    }

    return queryBuilder.getRawMany<RankingRow>();
  }

  private async findSubwayLineContext(query: RankingsQueryDto): Promise<SubwayLineContext> {
    const normalizedLine = this.normalizeSubwayLine(
      query.subway_line ?? this.parseSubwayLineKeyword(query.keyword),
    );
    const mappings =
      (await this.stationRegionMappingRepository.find({
        relations: ['station'],
      })) ?? [];
    const linesByRegionCode = new Map<string, string[]>();

    for (const mapping of mappings) {
      const lines = mapping.station.lines
        .map((line) => this.normalizeSubwayLine(line))
        .filter((line): line is string => line !== null);
      const existingLines = linesByRegionCode.get(mapping.regionCode) ?? [];
      linesByRegionCode.set(mapping.regionCode, [...new Set([...existingLines, ...lines])]);
    }

    if (!normalizedLine) {
      return {
        filterRegionCodes: null,
        linesByRegionCode,
        filterLine: null,
      };
    }

    const filterRegionCodes = [
      ...new Set(
        mappings
          .filter((mapping) =>
            mapping.station.lines
              .map((line) => this.normalizeSubwayLine(line))
              .includes(normalizedLine),
          )
          .map((mapping) => mapping.regionCode),
      ),
    ];

    return {
      filterRegionCodes,
      linesByRegionCode,
      filterLine: normalizedLine,
    };
  }

  private toRankingItem(
    row: RankingRow,
    category: RankingCategory,
    targetStation: Station | null,
    query: RankingsQueryDto,
    subwayLines: string[],
    filterLine: string | null,
    contractType: ContractType,
    snapshot: RegionSnapshot | null,
  ): RankingItemResponseDto & { distance_km: number | null } {
    const scores = {
      traffic: this.toFrontendScore(row.traffic_score),
      convenience: this.toFrontendScore(row.convenience_score),
      safety: this.toFrontendScore(row.safety_score),
      noise: this.toFrontendScore(row.noise_score),
    };

    return {
      rank: 0,
      region_code: row.region_code,
      region_name: row.region_name,
      sigungu_name: row.sigungu_name,
      sigungu_code: row.sigungu_code,
      score: this.getCategoryScore(row, category),
      housing_cost: housingCost(
        contractType,
        averageHousingValue(selectContractSnapshot(snapshot?.housingSnapshot, contractType)),
      ),
      commute_minutes: this.calculateCommuteMinutes(row, targetStation),
      scores,
      matched_subway_lines: filterLine ? subwayLines.filter((line) => line === filterLine) : [],
      distance_km: this.calculateDistanceKm(
        query.lat,
        query.lng,
        this.toNullableNumber(row.center_lat),
        this.toNullableNumber(row.center_lng),
      ),
    };
  }

  private getCategoryScore(row: RankingRow, category: RankingCategory): number {
    const scoreMap: Record<RankingCategory, number> = {
      safety: this.toFrontendScore(row.safety_score),
      traffic: this.toFrontendScore(row.traffic_score),
      convenience: this.toFrontendScore(row.convenience_score),
      noise: this.toFrontendScore(row.noise_score),
      overall: this.toFrontendScore(row.base_score),
    };

    return scoreMap[category];
  }

  private compareRankingItems(
    a: RankingItemResponseDto & { distance_km: number | null },
    b: RankingItemResponseDto & { distance_km: number | null },
    sort: RankingSort,
  ): number {
    if (sort === 'housing_cost') {
      return this.compareNullableNumbers(a.housing_cost.value, b.housing_cost.value);
    }

    if (sort === 'commute') {
      return this.compareNullableNumbers(a.commute_minutes, b.commute_minutes);
    }

    if (sort === 'current_location') {
      return this.compareNullableNumbers(a.distance_km, b.distance_km);
    }

    return b.score - a.score;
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

  private calculateCommuteMinutes(row: RankingRow, targetStation: Station | null): number | null {
    if (!targetStation) {
      return null;
    }

    const distanceKm = this.calculateDistanceKm(
      this.toNullableNumber(row.center_lat) ?? undefined,
      this.toNullableNumber(row.center_lng) ?? undefined,
      this.toNullableNumber(targetStation.lat),
      this.toNullableNumber(targetStation.lng),
    );

    if (distanceKm === null) {
      return null;
    }

    return Math.ceil(distanceKm * 3 + 12);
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

  private toRadians(value: number): number {
    return (value * Math.PI) / 180;
  }

  private toFrontendScore(value: number | string | null | undefined): number {
    const numberValue = this.toNullableNumber(value ?? null) ?? 0;
    const normalizedValue = numberValue <= 1 ? numberValue * 100 : numberValue;

    return Math.round(normalizedValue);
  }

  private toNullableNumber(value: number | string | null): number | null {
    if (value === null) {
      return null;
    }

    const numberValue = Number(value);

    return Number.isNaN(numberValue) ? null : numberValue;
  }

  private parseSubwayLineKeyword(keyword?: string): string | null {
    if (!keyword) {
      return null;
    }

    const match = keyword.trim().match(SUBWAY_LINE_KEYWORD_REGEX);

    if (!match) {
      return null;
    }

    return this.normalizeSubwayLine(match[1]);
  }

  private normalizeSubwayLine(line?: string | null): string | null {
    if (!line) {
      return null;
    }

    const normalizedLine = line.trim().replace(/호선$/g, '').replace(/^0+/, '');

    return toSupportedStationLine(line) ?? toSupportedStationLine(normalizedLine) ?? null;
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
