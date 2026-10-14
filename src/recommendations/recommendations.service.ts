import {
  BadRequestException,
  GoneException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Region } from '../region/entities/region.entity';
import { RegionSnapshot } from '../region/entities/region-snapshot.entity';
import { RegionSummary } from '../region/entities/region-summary.entity';
import { Session } from '../sessions/entities/session.entity';
import { DEFAULT_TARGET_STATION_NAME } from '../stations/default-target-station.constant';
import { Station } from '../stations/entities/station.entity';
import { toSupportedStationLines } from '../stations/station-line.util';
import {
  CreateRecommendationDto,
  RecommendationPriorityCategory,
} from './dto/create-recommendation.dto';
import {
  CreateRecommendationResponseDto,
  RecommendationCategoryScoresDto,
  RecommendationItemResponseDto,
  RecommendationResultResponseDto,
} from './dto/recommendation-response.dto';
import { RecommendationRequestLog } from './entities/recommendation-request-log.entity';
import { RecommendationResultCache } from './entities/recommendation-result-cache.entity';
import { ContractType, housingCost, isValidHousingBudget } from '../common/housing-contract';
import { selectContractSnapshot } from '../common/contract-snapshot';
import { createResultExpiration, isResultExpired } from '../common/result-expiration';
import { TargetStationInfo } from '../common/target-station.dto';

interface RecommendationPayload extends RecommendationResultResponseDto {
  weights: Record<RecommendationPriorityCategory, number>;
  data_version: string | null;
  scoring_version: string;
}

interface AiFeatureResponse {
  region_code: string;
  region_name: string;
  data_version?: string;
  feature_version?: string;
  noise_score?: number | null;
  safety_score?: number | null;
  convenience_score?: number | null;
  traffic_score?: number | null;
  base_score?: number | null;
}

interface AiHousingVisualizationResponse {
  housing?: {
    officetel?: {
      count?: number | null;
      value?: number | null;
    };
    rowhouse?: {
      count?: number | null;
      value?: number | null;
    };
    apartment?: {
      count?: number | null;
      value?: number | null;
    };
  };
}

interface RecommendationCandidate {
  regionCode: string;
  regionName: string;
  sigunguName: string | null;
  region: Region;
  summary: string | null;
  trafficScore: number | null | undefined;
  convenienceScore: number | null | undefined;
  safetyScore: number | null | undefined;
  noiseScore: number | null | undefined;
  baseScore: number | null | undefined;
  housingValue: number | null;
  contractType: ContractType;
  featureVersion: string | null;
}

interface Persona {
  persona_type: string;
  persona_title: string;
  persona_animal: string;
  persona_description: string;
}

const SEOUL_SIDO_CODE = '11';
const RECOMMENDATION_LIMIT = 5;
const SCORING_VERSION = 'be-onboarding-priority-v2';
const PERSONA_MAP: Record<string, Persona> = {
  'noise:safety': {
    persona_type: '바람 소리마저 살피며 숲길을 걷는 사슴',
    persona_title: '바람 소리마저 살피며 숲길을 걷는',
    persona_animal: '사슴',
    persona_description:
      '평온한 일상을 위해 주변 환경을 꼼꼼히 살펴봐요. 조용하면서도 안심하고 머물 수 있는 동네를 선호해요.',
  },
  'noise:convenience': {
    persona_type: '햇살 드는 창가를 찾아눕는 고양이',
    persona_title: '햇살 드는 창가를 찾아눕는',
    persona_animal: '고양이',
    persona_description:
      '고요함 속에서도 일상의 편리함은 놓치지 않아요. 햇살 좋은 카페와 필요한 상점이 가까운 동네를 선호해요.',
  },
  'noise:traffic': {
    persona_type: '조용한 길 끝에서 출구를 찾는 육지거북',
    persona_title: '조용한 길 끝에서 출구를 찾는',
    persona_animal: '육지거북',
    persona_description:
      '천천히 오래 머물 수 있는 환경을 중요하게 생각해요. 조용한 분위기를 유지하면서도 이동이 불편하지 않은 동네를 선호해요.',
  },
  'safety:noise': {
    persona_type: '파도가 잔잔한 해변을 찾는 바다거북',
    persona_title: '파도가 잔잔한 해변을 찾는',
    persona_animal: '바다거북',
    persona_description:
      '마음 놓고 머물 수 있는 평온함을 가장 중요하게 생각해요. 소란스럽지 않고 긴장을 내려놓을 수 있는 동네에서 편안함을 느껴요.',
  },
  'safety:convenience': {
    persona_type: '든든한 울타리 곁에 머무는 강아지',
    persona_title: '든든한 울타리 곁에 머무는',
    persona_animal: '강아지',
    persona_description:
      '편안한 일상은 든든한 환경에서 시작된다고 믿어요. 걱정 없이 생활할 수 있고 필요한 것들이 가까운 곳을 선호해요.',
  },
  'safety:traffic': {
    persona_type: '안심하고 발걸음을 옮기는 거위',
    persona_title: '안심하고 발걸음을 옮기는',
    persona_animal: '거위',
    persona_description:
      '안전이 기본이 되어야 생활도 편해진다고 생각해요. 마음 놓고 다닐 수 있으면서 교통까지 편리한 동네가 잘 맞아요.',
  },
  'convenience:noise': {
    persona_type: '편안한 일상 속을 헤엄치는 금붕어',
    persona_title: '편안한 일상 속을 헤엄치는',
    persona_animal: '금붕어',
    persona_description:
      '사소한 불편도 일상의 만족도를 크게 좌우해요. 조용하면서도 필요한 시설이 가까운 곳이 잘 맞아요.',
  },
  'convenience:safety': {
    persona_type: '익숙한 일상을 지켜내는 닭',
    persona_title: '익숙한 일상을 지켜내는',
    persona_animal: '닭',
    persona_description:
      '규칙적이고 안정적인 일상을 중요하게 생각해요. 필요한 시설이 가까우면서도 안심하고 생활할 수 있는 동네를 선호해요.',
  },
  'convenience:traffic': {
    persona_type: '가장 영리한 길목을 찾는 여우',
    persona_title: '가장 영리한 길목을 찾는',
    persona_animal: '여우',
    persona_description:
      '효율적인 선택에 능숙한 타입이네요. 생활 편의시설과 교통 접근성을 빠르게 비교해 최적의 동네를 찾아요.',
  },
  'traffic:noise': {
    persona_type: '바쁘게 움직여도 평화를 잃지 않는 토끼',
    persona_title: '바쁘게 움직여도 평화를 잃지 않는',
    persona_animal: '토끼',
    persona_description:
      '활동량이 많아 이동은 빨라야 하지만, 집에서는 충분히 쉬고 싶어요. 교통이 편리하면서도 소음이 적은 동네가 잘 맞아요.',
  },
  'traffic:safety': {
    persona_type: '마음 편한 길을 따라가는 달팽이',
    persona_title: '마음 편한 길을 따라가는',
    persona_animal: '달팽이',
    persona_description:
      '서두르기보다 마음 놓고 생활할 수 있는 환경을 중요하게 생각해요. 안전하면서도 편안하게 이동할 수 있는 동네를 선호해요.',
  },
  'traffic:convenience': {
    persona_type: '멀리까지 내다보며 움직이는 기린',
    persona_title: '멀리까지 내다보며 움직이는',
    persona_animal: '기린',
    persona_description:
      '한발 앞서 내다보며 실용적으로 판단해요. 지금의 편리함뿐 아니라 앞으로의 동선까지 고려해 선택해요.',
  },
};

@Injectable()
export class RecommendationsService {
  constructor(
    @InjectRepository(RecommendationRequestLog)
    private readonly recommendationRequestLogRepository: Repository<RecommendationRequestLog>,

    @InjectRepository(RecommendationResultCache)
    private readonly recommendationResultCacheRepository: Repository<RecommendationResultCache>,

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
  ) {}

  async createRecommendation(
    body: CreateRecommendationDto,
  ): Promise<CreateRecommendationResponseDto> {
    await this.assertSessionExists(body.session_id);

    const [onboarding, summaries] = await Promise.all([
      this.onboardingRepository.findOne({
        where: { sessionId: body.session_id },
      }),
      this.regionSummaryRepository.find({
        relations: ['region'],
      }),
    ]);
    if (
      !onboarding ||
      !isValidHousingBudget(
        onboarding.contractType,
        onboarding.housingBudget === null ? null : Number(onboarding.housingBudget),
      )
    ) {
      throw new BadRequestException({
        error: {
          code: 'ONBOARDING_INCOMPLETE',
          message: '계약 유형과 온보딩 정보를 설정해주세요.',
        },
      });
    }
    const targetStation = await this.findTargetStation(onboarding);
    const weights = this.toPriorityWeights(body.priority_categories);
    const summaryMap = new Map(summaries.map((summary) => [summary.regionCode, summary.summary]));
    const snapshotCandidates = await this.findSnapshotRecommendationCandidates(
      summaryMap,
      onboarding.contractType,
    );
    if (snapshotCandidates.length === 0) {
      throw new InternalServerErrorException({
        error: {
          code: 'RECOMMENDATION_FAILED',
          message: '추천 생성에 실패했습니다.',
        },
      });
    }
    const candidates = this.filterCandidatesByOnboarding(
      snapshotCandidates,
      onboarding,
      targetStation,
    );
    const recommendations = candidates
      .map((candidate) => this.toRecommendationItem(candidate, weights, targetStation))
      .sort((a, b) => b.matching_score - a.matching_score)
      .slice(0, RECOMMENDATION_LIMIT)
      .map((item, index) => ({
        ...item,
        rank: index + 1,
      }));

    if (recommendations.length === 0) {
      throw new InternalServerErrorException({
        error: {
          code: 'RECOMMENDATION_FAILED',
          message: '추천 생성에 실패했습니다.',
        },
      });
    }

    const requestId = randomUUID();
    const persona = this.buildPersona(body.priority_categories);
    const dataVersion = candidates[0]?.featureVersion ?? null;
    const expiresAt = createResultExpiration();
    const payload: RecommendationPayload = {
      request_id: requestId,
      contract_type: onboarding.contractType,
      target_station: this.toTargetStationInfo(targetStation),
      expires_at: expiresAt.toISOString(),
      persona_type: persona.persona_type,
      persona_title: persona.persona_title,
      persona_animal: persona.persona_animal,
      persona_description: persona.persona_description,
      priority_categories: body.priority_categories,
      weights,
      data_version: dataVersion,
      scoring_version: SCORING_VERSION,
      recommendations,
    };
    const resultRegionCodes = recommendations.map((recommendation) => recommendation.region_code);
    const representativeRegionCode = recommendations[0].region_code;

    await this.recommendationRequestLogRepository.save({
      sessionId: body.session_id,
      regionCode: representativeRegionCode,
      weights,
      resultRegionCodes,
      featureVersion: dataVersion,
      modelVersion: SCORING_VERSION,
    });
    await this.recommendationResultCacheRepository.save({
      cacheKey: requestId,
      regionCode: representativeRegionCode,
      weights,
      resultPayload: payload as unknown as Record<string, unknown>,
      featureVersion: dataVersion,
      modelVersion: SCORING_VERSION,
      expiresAt,
    });

    return {
      request_id: payload.request_id,
      contract_type: payload.contract_type,
      target_station: payload.target_station,
      expires_at: payload.expires_at,
      persona_type: payload.persona_type,
      persona_title: payload.persona_title,
      persona_animal: payload.persona_animal,
      persona_description: payload.persona_description,
      recommendations: payload.recommendations.slice(0, RECOMMENDATION_LIMIT),
    };
  }

  async findRecommendationResult(requestId: string): Promise<RecommendationResultResponseDto> {
    const cache = await this.recommendationResultCacheRepository.findOne({
      where: { cacheKey: requestId },
    });

    if (!cache) {
      throw new NotFoundException({
        error: {
          code: 'RECOMMENDATION_NOT_FOUND',
          message: '추천 결과를 찾을 수 없습니다.',
        },
      });
    }

    if (isResultExpired(cache.expiresAt)) {
      throw new GoneException({
        error: {
          code: 'RECOMMENDATION_EXPIRED',
          message: '추천 결과 공유 링크가 만료되었습니다.',
        },
      });
    }

    const payload = cache.resultPayload as unknown as RecommendationPayload;

    return {
      request_id: payload.request_id,
      contract_type: payload.contract_type,
      target_station: payload.target_station ?? null,
      expires_at: payload.expires_at ?? cache.expiresAt?.toISOString() ?? null,
      persona_type: payload.persona_type,
      persona_title: payload.persona_title,
      persona_animal: payload.persona_animal,
      persona_description: payload.persona_description,
      priority_categories: payload.priority_categories,
      recommendations: payload.recommendations.slice(0, RECOMMENDATION_LIMIT),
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

  private toPriorityWeights(
    priorityCategories: RecommendationPriorityCategory[],
  ): Record<RecommendationPriorityCategory, number> {
    const totalWeight = priorityCategories.reduce((sum, _, index) => {
      return sum + (priorityCategories.length - index);
    }, 0);

    return priorityCategories.reduce(
      (weights, category, index) => ({
        ...weights,
        [category]: (priorityCategories.length - index) / totalWeight,
      }),
      {} as Record<RecommendationPriorityCategory, number>,
    );
  }

  private toRecommendationItem(
    candidate: RecommendationCandidate,
    weights: Record<RecommendationPriorityCategory, number>,
    targetStation: Station | null,
  ): RecommendationItemResponseDto {
    const categoryScores = this.toCategoryScores(candidate);
    const matchingScore = Object.entries(weights).reduce((score, [category, weight]) => {
      return score + categoryScores[category as RecommendationPriorityCategory] * weight;
    }, 0);

    return {
      rank: 0,
      region_code: candidate.regionCode,
      region_name: candidate.regionName,
      sigungu_name: candidate.sigunguName,
      matching_score: Math.round(matchingScore),
      housing_cost: housingCost(candidate.contractType, candidate.housingValue),
      commute_minutes: this.calculateCommuteMinutes(candidate.region, targetStation),
      category_scores: categoryScores,
      summary: candidate.summary,
    };
  }

  private toCategoryScores(candidate: RecommendationCandidate): RecommendationCategoryScoresDto {
    return {
      traffic: this.toFrontendScore(candidate.trafficScore),
      convenience: this.toFrontendScore(candidate.convenienceScore),
      safety: this.toFrontendScore(candidate.safetyScore),
      noise: this.toFrontendScore(candidate.noiseScore),
    };
  }

  private async findSnapshotRecommendationCandidates(
    summaryMap: Map<string, string | null>,
    contractType: ContractType,
  ): Promise<RecommendationCandidate[]> {
    const snapshots = await this.regionSnapshotRepository.find({
      relations: ['region'],
    });

    const candidates: Array<RecommendationCandidate | null> = snapshots.map((snapshot) => {
      const region = snapshot.region;
      const feature = snapshot.featureSnapshot as AiFeatureResponse | null | undefined;
      const housing = selectContractSnapshot(
        snapshot.housingSnapshot,
        contractType,
      ) as AiHousingVisualizationResponse | null;

      if (!region || region.sidoCode !== SEOUL_SIDO_CODE || !feature) {
        return null;
      }

      const housingValues = this.findHousingValues(housing);

      return {
        regionCode: region.regionCode,
        regionName: region.regionName,
        sigunguName: region.sigunguName,
        region,
        summary: summaryMap.get(region.regionCode) ?? null,
        trafficScore: feature.traffic_score,
        convenienceScore: feature.convenience_score,
        safetyScore: feature.safety_score,
        noiseScore: feature.noise_score,
        baseScore: feature.base_score,
        housingValue: this.calculateAverage(housingValues),
        contractType,
        featureVersion: feature.data_version ?? feature.feature_version ?? null,
      };
    });

    return candidates.filter(
      (candidate): candidate is RecommendationCandidate => candidate !== null,
    );
  }

  private filterCandidatesByOnboarding(
    candidates: RecommendationCandidate[],
    onboarding: Onboarding | null,
    targetStation: Station | null,
  ): RecommendationCandidate[] {
    const budget =
      onboarding?.housingBudget === null || !onboarding ? null : Number(onboarding.housingBudget);
    const maxCommuteMinutes = onboarding?.maxCommuteMinutes;
    let filteredCandidates = candidates;

    if (budget !== null) {
      filteredCandidates = filteredCandidates.filter(
        (candidate) => candidate.housingValue !== null && candidate.housingValue <= budget,
      );

      if (filteredCandidates.length === 0) {
        throw new UnprocessableEntityException({
          error: {
            code: 'NO_REGION_WITHIN_HOUSING_BUDGET',
            message: '설정한 주거비 예산에 맞는 지역이 없습니다.',
          },
        });
      }
    }

    if (maxCommuteMinutes !== null && maxCommuteMinutes !== undefined) {
      filteredCandidates = filteredCandidates.filter((candidate) => {
        const commuteMinutes = this.calculateCommuteMinutes(candidate.region, targetStation);
        return commuteMinutes !== null && commuteMinutes <= maxCommuteMinutes;
      });

      if (filteredCandidates.length === 0) {
        throw new UnprocessableEntityException({
          error: {
            code: 'NO_REGION_WITHIN_COMMUTE_TIME',
            message: '설정한 최대 소요시간에 맞는 지역이 없습니다.',
          },
        });
      }
    }

    return filteredCandidates;
  }

  private findHousingValues(housing: AiHousingVisualizationResponse | null | undefined): number[] {
    return [housing?.housing?.rowhouse, housing?.housing?.officetel, housing?.housing?.apartment]
      .filter((item) => (item?.count ?? 0) > 0)
      .map((item) => this.toNullableNumber(item?.value ?? null))
      .filter((value): value is number => value !== null);
  }

  private calculateAverage(values: number[]): number | null {
    if (values.length === 0) {
      return null;
    }

    const average = values.reduce((sum, value) => sum + value, 0) / values.length;

    return Math.round(average * 100) / 100;
  }

  private buildPersona(priorityCategories: RecommendationPriorityCategory[]): Persona {
    const [firstCategory, secondCategory] = priorityCategories;
    const persona = PERSONA_MAP[`${firstCategory}:${secondCategory}`];

    if (persona) {
      return persona;
    }

    return {
      persona_type: '나에게 맞는 생활 반경을 찾는 탐색가',
      persona_title: '나에게 맞는 생활 반경을 찾는',
      persona_animal: '탐색가',
      persona_description: '우선순위에 맞춰 생활하기 좋은 동네를 폭넓게 살펴봐요.',
    };
  }

  private async findTargetStation(onboarding: Onboarding | null): Promise<Station | null> {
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
          message: '온보딩 정보를 찾을 수 없습니다.',
        },
      });
    }
  }
}
