import { BadRequestException, GoneException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { In, Repository } from 'typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Region } from '../region/entities/region.entity';
import { RegionSnapshot } from '../region/entities/region-snapshot.entity';
import { RegionSummary } from '../region/entities/region-summary.entity';
import { StationRegionMapping } from '../region/entities/station-region-mapping.entity';
import { Session } from '../sessions/entities/session.entity';
import { DEFAULT_TARGET_STATION_NAME } from '../stations/default-target-station.constant';
import { Station } from '../stations/entities/station.entity';
import { toSupportedStationLines } from '../stations/station-line.util';
import {
  ComparisonCategoryTopRegionsResponseDto,
  ComparisonNearbyStationResponseDto,
  ComparisonRegionResponseDto,
  ComparisonResultResponseDto,
  ComparisonScoresResponseDto,
  CreateComparisonResponseDto,
} from './dto/comparison-response.dto';
import { CreateComparisonDto } from './dto/create-comparison.dto';
import { ComparisonLog } from './entities/comparison-log.entity';
import { ContractType, housingCost, resolveContractType } from '../common/housing-contract';
import { selectContractSnapshot } from '../common/contract-snapshot';
import { createResultExpiration, isResultExpired } from '../common/result-expiration';
import { TargetStationInfo } from '../common/target-station.dto';

const SEOUL_SIDO_CODE = '11';
const COMPARISON_SCORING_VERSION = 'be-comparison-v1';
const COMPARISON_CATEGORIES = ['traffic', 'convenience', 'safety', 'noise'] as const;
const DEFAULT_RENT_BY_HOUSING_TYPE = ['villa', 'officetel', 'apartment'];
const AI_SUMMARY_REQUEST_TIMEOUT_MS = 10000;

type ComparisonCategory = (typeof COMPARISON_CATEGORIES)[number];

interface AiFeatureResponse {
  region_code: string;
  region_name: string;
  data_version?: string;
  feature_version?: string;
  model_version?: string;
  noise_score?: number | null;
  safety_score?: number | null;
  convenience_score?: number | null;
  traffic_score?: number | null;
  base_score?: number | null;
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
}

interface AiSummaryResponse {
  summary_type: 'single' | 'comparison';
  summary: string;
  mentioned_metrics?: string[];
  data_warning?: boolean;
}

interface ComparisonResultSource {
  comparisonId: string;
  sessionId: string | null;
  contractType: ContractType;
  regionCodes: string[];
  aiSummary: string | null;
  expiresAt: Date | null;
}

@Injectable()
export class ComparisonsService {
  constructor(
    @InjectRepository(ComparisonLog)
    private readonly comparisonLogRepository: Repository<ComparisonLog>,

    @InjectRepository(Session)
    private readonly sessionRepository: Repository<Session>,

    @InjectRepository(Onboarding)
    private readonly onboardingRepository: Repository<Onboarding>,

    @InjectRepository(Region)
    private readonly regionRepository: Repository<Region>,

    @InjectRepository(RegionSnapshot)
    private readonly regionSnapshotRepository: Repository<RegionSnapshot>,

    @InjectRepository(RegionSummary)
    private readonly regionSummaryRepository: Repository<RegionSummary>,

    @InjectRepository(Station)
    private readonly stationRepository: Repository<Station>,

    @InjectRepository(StationRegionMapping)
    private readonly stationRegionMappingRepository: Repository<StationRegionMapping>,
  ) {}

  async createComparison(body: CreateComparisonDto): Promise<CreateComparisonResponseDto> {
    const regionCodes = [...new Set(body.region_codes)];
    this.validateRegionCount(regionCodes);

    if (body.session_id) {
      await this.assertSessionExists(body.session_id);
    }
    const onboarding = body.session_id
      ? await this.onboardingRepository.findOne({ where: { sessionId: body.session_id } })
      : null;
    const contractType = resolveContractType(onboarding?.contractType, body.contract_type);

    const [regions, summaries] = await Promise.all([
      this.findRegions(regionCodes),
      this.regionSummaryRepository.find({
        where: {
          regionCode: In(regionCodes),
        },
      }),
    ]);

    if (regions.length !== regionCodes.length) {
      throw new NotFoundException({
        error: {
          code: 'REGION_NOT_FOUND',
          message: '비교할 지역 정보를 찾을 수 없습니다.',
        },
      });
    }

    const comparisonId = randomUUID();
    const firstSummary = summaries[0] ?? null;
    const aiSummary = await this.findAiSummary(regionCodes, contractType);
    const expiresAt = createResultExpiration();
    const resultPayload = await this.buildComparisonResult(
      {
        comparisonId,
        sessionId: body.session_id ?? null,
        contractType,
        regionCodes,
        aiSummary,
        expiresAt,
      },
      regions,
      summaries,
    );

    await this.comparisonLogRepository.save({
      comparisonId,
      sessionId: body.session_id ?? null,
      contractType,
      regionCodes,
      featureVersion: firstSummary?.featureVersion ?? null,
      modelVersion: firstSummary?.modelVersion ?? COMPARISON_SCORING_VERSION,
      aiSummary,
      resultPayload: resultPayload as unknown as Record<string, unknown>,
      expiresAt,
    });

    return {
      comparison_id: comparisonId,
      expires_at: expiresAt.toISOString(),
    };
  }

  async findComparisonResult(comparisonId: string): Promise<ComparisonResultResponseDto> {
    const comparison = await this.comparisonLogRepository.findOne({
      where: { comparisonId },
    });

    if (!comparison) {
      throw new NotFoundException({
        error: {
          code: 'COMPARISON_NOT_FOUND',
          message: '비교 결과를 찾을 수 없습니다.',
        },
      });
    }

    if (isResultExpired(comparison.expiresAt)) {
      throw new GoneException({
        error: {
          code: 'COMPARISON_EXPIRED',
          message: '비교 결과 공유 링크가 만료되었습니다.',
        },
      });
    }

    if (comparison.resultPayload) {
      return comparison.resultPayload as unknown as ComparisonResultResponseDto;
    }

    return this.buildComparisonResult(comparison);
  }

  private async buildComparisonResult(
    comparison: ComparisonResultSource,
    preloadedRegions?: Region[],
    preloadedSummaries?: RegionSummary[],
  ): Promise<ComparisonResultResponseDto> {
    const regionAndSummaryPromise =
      preloadedRegions && preloadedSummaries
        ? Promise.resolve([preloadedRegions, preloadedSummaries] as const)
        : Promise.all([
            this.findRegions(comparison.regionCodes),
            this.regionSummaryRepository.find({
              where: {
                regionCode: In(comparison.regionCodes),
              },
            }),
          ]);

    const [[regions, summaries], targetStation, aiFeatures, aiHousingVisualizations] =
      await Promise.all([
        regionAndSummaryPromise,
        this.findTargetStation(comparison.sessionId),
        this.findAiFeatureMap(comparison.regionCodes),
        this.findAiHousingVisualizationMap(comparison.regionCodes, comparison.contractType),
      ]);
    const regionMap = new Map(regions.map((region) => [region.regionCode, region]));
    const summaryMap = new Map(summaries.map((summary) => [summary.regionCode, summary]));
    const responseRegions = await Promise.all(
      comparison.regionCodes.map(async (regionCode) => {
        const region = regionMap.get(regionCode);

        if (!region) {
          throw new NotFoundException({
            error: {
              code: 'REGION_NOT_FOUND',
              message: '비교할 지역 정보를 찾을 수 없습니다.',
            },
          });
        }

        return this.toComparisonRegion(
          region,
          summaryMap.get(regionCode) ?? null,
          targetStation,
          aiFeatures.get(regionCode) ?? null,
          aiHousingVisualizations.get(regionCode) ?? null,
          comparison.contractType,
        );
      }),
    );

    return {
      comparison_id: comparison.comparisonId,
      contract_type: comparison.contractType,
      target_station: this.toTargetStationInfo(targetStation),
      expires_at: comparison.expiresAt?.toISOString() ?? null,
      regions: responseRegions,
      category_top_regions: this.findCategoryTopRegions(responseRegions),
      ai_summary: comparison.aiSummary ?? this.buildComparisonSummary(responseRegions),
    };
  }

  private toTargetStationInfo(station: Station | null): TargetStationInfo | null {
    if (!station) {
      return null;
    }

    return {
      station_id: station.stationId,
      station_name: station.stationName,
      lines: toSupportedStationLines(station.lines ?? []),
    };
  }

  private validateRegionCount(regionCodes: string[]): void {
    if (regionCodes.length < 2 || regionCodes.length > 3) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_REGION_COUNT',
          message: '비교는 2~3개 지역만 가능합니다.',
        },
      });
    }
  }

  private findRegions(regionCodes: string[]): Promise<Region[]> {
    return this.regionRepository.find({
      where: {
        regionCode: In(regionCodes),
        sidoCode: SEOUL_SIDO_CODE,
      },
    });
  }

  private async toComparisonRegion(
    region: Region,
    summary: RegionSummary | null,
    targetStation: Station | null,
    aiFeature: AiFeatureResponse | null,
    aiHousingVisualization: AiHousingVisualizationResponse | null,
    contractType: ContractType,
  ): Promise<ComparisonRegionResponseDto> {
    const rentByHousingType = this.toComparisonRentByHousingType(aiHousingVisualization);

    return {
      region_code: region.regionCode,
      region_name: region.regionName,
      sigungu_name: region.sigunguName,
      score: this.toFrontendScore(aiFeature?.base_score ?? summary?.baseScore),
      housing_cost: housingCost(contractType, this.calculateAverageMonthlyRent(rentByHousingType)),
      commute_minutes: this.calculateCommuteMinutes(region, targetStation),
      scores: this.toComparisonScores(summary, aiFeature),
      housing_cost_by_housing_type: rentByHousingType,
      nearby_stations: await this.findNearbyStations(region.regionCode),
    };
  }

  private toComparisonRentByHousingType(
    housingVisualization: AiHousingVisualizationResponse | null,
  ): ComparisonRegionResponseDto['housing_cost_by_housing_type'] {
    if (!housingVisualization) {
      return DEFAULT_RENT_BY_HOUSING_TYPE.map((housingType) => ({
        housing_type: housingType,
        average_value: null,
      }));
    }

    return [
      {
        housing_type: 'villa',
        average_value: housingVisualization.housing?.rowhouse?.value ?? null,
      },
      {
        housing_type: 'officetel',
        average_value: housingVisualization.housing?.officetel?.value ?? null,
      },
      {
        housing_type: 'apartment',
        average_value: housingVisualization.housing?.apartment?.value ?? null,
      },
    ];
  }

  private calculateAverageMonthlyRent(
    rentByHousingType: ComparisonRegionResponseDto['housing_cost_by_housing_type'],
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

  private toComparisonScores(
    summary: RegionSummary | null,
    aiFeature: AiFeatureResponse | null,
  ): ComparisonScoresResponseDto {
    return {
      traffic: this.toFrontendScore(aiFeature?.traffic_score ?? summary?.trafficScore),
      convenience: this.toFrontendScore(aiFeature?.convenience_score ?? summary?.convenienceScore),
      safety: this.toFrontendScore(aiFeature?.safety_score ?? summary?.safetyScore),
      noise: this.toFrontendScore(aiFeature?.noise_score ?? summary?.noiseScore),
    };
  }

  private findCategoryTopRegions(
    regions: ComparisonRegionResponseDto[],
  ): ComparisonCategoryTopRegionsResponseDto {
    return COMPARISON_CATEGORIES.reduce((topRegions, category) => {
      const topRegion = regions.reduce<ComparisonRegionResponseDto | null>((currentTop, region) => {
        if (!currentTop || region.scores[category] > currentTop.scores[category]) {
          return region;
        }

        return currentTop;
      }, null);

      return {
        ...topRegions,
        [category]: topRegion?.region_name ?? null,
      };
    }, {} as ComparisonCategoryTopRegionsResponseDto);
  }

  private buildComparisonSummary(regions: ComparisonRegionResponseDto[]): string | null {
    if (regions.length === 0) {
      return null;
    }

    const topByScore = [...regions].sort((a, b) => b.score - a.score)[0];
    const topTraffic = this.findTopRegionByCategory(regions, 'traffic');
    const topConvenience = this.findTopRegionByCategory(regions, 'convenience');

    return `${regions.map((region) => region.region_name).join(', ')}을 비교했어요. 종합 점수는 ${topByScore.region_name}이 가장 높고, 교통 점수는 ${topTraffic.region_name}, 생활편의 점수는 ${topConvenience.region_name}이 가장 높아요.`;
  }

  private findTopRegionByCategory(
    regions: ComparisonRegionResponseDto[],
    category: ComparisonCategory,
  ): ComparisonRegionResponseDto {
    return [...regions].sort((a, b) => b.scores[category] - a.scores[category])[0];
  }

  private async findNearbyStations(
    regionCode: string,
  ): Promise<ComparisonNearbyStationResponseDto[]> {
    const mappings = await this.stationRegionMappingRepository.find({
      where: { regionCode },
      relations: ['station'],
    });

    return mappings.map((mapping) => ({
      station_id: mapping.station.stationId,
      station_name: mapping.station.stationName,
      lines: toSupportedStationLines(mapping.station.lines),
    }));
  }

  private async findTargetStation(sessionId: string | null): Promise<Station | null> {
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

  private toFrontendScore(value: number | string | null | undefined): number {
    const numberValue = this.toNullableNumber(value ?? null) ?? 0;
    const normalizedValue = numberValue <= 1 ? numberValue * 100 : numberValue;

    return Math.round(normalizedValue);
  }

  private async findAiFeatureMap(regionCodes: string[]): Promise<Map<string, AiFeatureResponse>> {
    const features = await Promise.all(
      regionCodes.map((regionCode) => this.findAiFeature(regionCode)),
    );

    return new Map(
      features
        .filter((feature): feature is AiFeatureResponse => feature !== null)
        .map((feature) => [feature.region_code, feature]),
    );
  }

  private async findAiFeature(regionCode: string): Promise<AiFeatureResponse | null> {
    const snapshot = await this.regionSnapshotRepository.findOne({
      where: { regionCode },
      select: ['featureSnapshot'],
    });
    const featureSnapshot = snapshot?.featureSnapshot as AiFeatureResponse | null | undefined;

    if (featureSnapshot) {
      return featureSnapshot;
    }

    return null;
  }

  private async findAiHousingVisualizationMap(
    regionCodes: string[],
    contractType: ContractType,
  ): Promise<Map<string, AiHousingVisualizationResponse>> {
    const visualizations = await Promise.all(
      regionCodes.map((regionCode) => this.findAiHousingVisualization(regionCode, contractType)),
    );

    return new Map(
      visualizations
        .filter(
          (visualization): visualization is AiHousingVisualizationResponse =>
            visualization !== null,
        )
        .map((visualization) => [visualization.region_code, visualization]),
    );
  }

  private async findAiHousingVisualization(
    regionCode: string,
    contractType: ContractType,
  ): Promise<AiHousingVisualizationResponse | null> {
    const snapshot = await this.regionSnapshotRepository.findOne({
      where: { regionCode },
      select: ['housingSnapshot'],
    });
    const housingSnapshot = selectContractSnapshot(
      snapshot?.housingSnapshot,
      contractType,
    ) as unknown as AiHousingVisualizationResponse | null;

    if (housingSnapshot) {
      return housingSnapshot;
    }

    return null;
  }

  private async findAiSummary(
    regionCodes: string[],
    contractType: ContractType,
  ): Promise<string | null> {
    const aiServerBaseUrl = this.getAiServerApiBaseUrl();

    if (!aiServerBaseUrl) {
      return null;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), AI_SUMMARY_REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(`${aiServerBaseUrl}/regions/comparison-summary`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ region_codes: regionCodes, contract_type: contractType }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return null;
      }

      const summary = (await response.json()) as AiSummaryResponse;

      return summary.summary ?? null;
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  private getAiServerApiBaseUrl(): string | null {
    const aiServerBaseUrl = process.env.AI_SERVER_BASE_URL?.replace(/\/$/g, '');

    if (!aiServerBaseUrl) {
      return null;
    }

    return /\/api\/v\d+$/i.test(aiServerBaseUrl) ? aiServerBaseUrl : `${aiServerBaseUrl}/api/v1`;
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
