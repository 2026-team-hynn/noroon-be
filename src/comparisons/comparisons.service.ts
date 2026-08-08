import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { In, Repository } from 'typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Region } from '../region/entities/region.entity';
import { RegionSummary } from '../region/entities/region-summary.entity';
import { StationRegionMapping } from '../region/entities/station-region-mapping.entity';
import { Session } from '../sessions/entities/session.entity';
import { Station } from '../stations/entities/station.entity';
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

const SEOUL_SIDO_CODE = '11';
const COMPARISON_SCORING_VERSION = 'be-comparison-v1';
const COMPARISON_CATEGORIES = [
  'housing',
  'traffic',
  'convenience',
  'safety',
  'noise',
  'education',
] as const;
const DEFAULT_RENT_BY_HOUSING_TYPE = ['villa', 'officetel', 'apartment'];

type ComparisonCategory = (typeof COMPARISON_CATEGORIES)[number];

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

    await this.comparisonLogRepository.save({
      comparisonId,
      sessionId: body.session_id ?? null,
      regionCodes,
      featureVersion: firstSummary?.featureVersion ?? null,
      modelVersion: firstSummary?.modelVersion ?? COMPARISON_SCORING_VERSION,
    });

    return {
      comparison_id: comparisonId,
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

    const [regions, summaries, targetStation] = await Promise.all([
      this.findRegions(comparison.regionCodes),
      this.regionSummaryRepository.find({
        where: {
          regionCode: In(comparison.regionCodes),
        },
      }),
      this.findTargetStation(comparison.sessionId),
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

        return this.toComparisonRegion(region, summaryMap.get(regionCode) ?? null, targetStation);
      }),
    );

    return {
      comparison_id: comparison.comparisonId,
      regions: responseRegions,
      category_top_regions: this.findCategoryTopRegions(responseRegions),
      ai_summary: this.buildComparisonSummary(responseRegions),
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
  ): Promise<ComparisonRegionResponseDto> {
    return {
      region_code: region.regionCode,
      region_name: region.regionName,
      sigungu_name: region.sigunguName,
      score: this.toFrontendScore(summary?.baseScore),
      average_monthly_rent: null,
      commute_minutes: this.calculateCommuteMinutes(region, targetStation),
      scores: this.toComparisonScores(summary),
      rent_by_housing_type: DEFAULT_RENT_BY_HOUSING_TYPE.map((housingType) => ({
        housing_type: housingType,
        average_monthly_rent: null,
      })),
      nearby_stations: await this.findNearbyStations(region.regionCode),
    };
  }

  private toComparisonScores(summary: RegionSummary | null): ComparisonScoresResponseDto {
    return {
      housing: this.toFrontendScore(summary?.housingScore),
      traffic: this.toFrontendScore(summary?.trafficScore),
      convenience: this.toFrontendScore(summary?.convenienceScore),
      safety: this.toFrontendScore(summary?.safetyScore),
      noise: this.toFrontendScore(summary?.noiseScore),
      education: 0,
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
      lines: mapping.station.lines,
    }));
  }

  private async findTargetStation(sessionId: string | null): Promise<Station | null> {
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
