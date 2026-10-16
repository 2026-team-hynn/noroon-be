import 'reflect-metadata';
import * as dotenv from 'dotenv';
import { DataSource, Repository } from 'typeorm';
import { RegionMapping } from '../region/entities/region-mapping.entity';
import { RegionSnapshot, RegionSnapshotJson } from '../region/entities/region-snapshot.entity';
import { RegionSummary } from '../region/entities/region-summary.entity';
import { Region } from '../region/entities/region.entity';
import {
  AI_SUMMARY_CATEGORIES,
  applyCategorySummaries,
  hasRefreshedCategorySummaries,
} from './region-category-summary';
import { withoutHousingSummaries } from './region-housing-summary';
import { buildPopulationSnapshot, PopulationAgeGroup } from './region-population-snapshot';

interface AiFeatureSnapshot extends RegionSnapshotJson {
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

interface PercentileCategorySnapshot extends RegionSnapshotJson {
  category_key: string;
  category_score?: number | null;
  top_percent?: number | null;
  percentile_label?: '상위' | '하위';
  display_percent?: number | null;
}

interface PercentileMetricSnapshot extends RegionSnapshotJson {
  category_key: string;
  metric_key?: string;
  display_name?: string;
  unit?: string | null;
  display_value?: number | null;
  direction?: string | null;
  top_percent?: number | null;
  percentile_label?: '상위' | '하위';
  display_percent?: number | null;
}

interface SnapshotPayload {
  feature: RegionSnapshotJson | null;
  comparison: RegionSnapshotJson | null;
  percentile: RegionSnapshotJson | null;
  housing: RegionSnapshotJson | null;
  population: RegionSnapshotJson | null;
  recommendation: RegionSnapshotJson | null;
  analysis: RegionSnapshotJson | null;
  summaryAvailable?: boolean;
}

interface AiCategorySummary extends RegionSnapshotJson {
  category_key?: string;
  available?: boolean;
  summary?: string | null;
  mentioned_metrics?: string[];
  data_warning?: boolean;
}

const SEOUL_SIDO_CODE = '11';
const ANALYSIS_SCORE_CATEGORIES = ['traffic', 'convenience', 'safety', 'noise'] as const;
const AI_CONTRACT_TYPE = 'monthly';
const SNAPSHOT_FETCH_CONCURRENCY = Number(process.env.REGION_SNAPSHOT_CONCURRENCY ?? 3);
const SNAPSHOT_REQUEST_TIMEOUT_MS = Number(process.env.REGION_SNAPSHOT_TIMEOUT_MS ?? 30000);
const SHOULD_REFRESH_AI_SUMMARY = process.env.REGION_SNAPSHOT_REFRESH_AI_SUMMARY !== 'false';
const SHOULD_REFRESH_FEATURE_ONLY = process.env.REGION_SNAPSHOT_FEATURE_ONLY === 'true';
const SHOULD_REFRESH_HOUSING_ONLY = process.env.REGION_SNAPSHOT_HOUSING_ONLY === 'true';
const SHOULD_REFRESH_DETAIL_ONLY = process.env.REGION_SNAPSHOT_DETAIL_ONLY === 'true';
const SHOULD_REFRESH_AI_SUMMARY_ONLY = process.env.REGION_SNAPSHOT_AI_SUMMARY_ONLY === 'true';
const SHOULD_REFRESH_RECOMMENDATION_ONLY =
  process.env.REGION_SNAPSHOT_RECOMMENDATION_ONLY === 'true';
const SHOULD_REFRESH_POPULATION_ONLY = process.env.REGION_SNAPSHOT_POPULATION_ONLY === 'true';
const SHOULD_CLEAR_HOUSING_SUMMARY_ONLY =
  process.env.REGION_SNAPSHOT_CLEAR_HOUSING_SUMMARY_ONLY === 'true';

dotenv.config();

const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [Region, RegionMapping, RegionSummary, RegionSnapshot],
  synchronize: false,
});

async function main(): Promise<void> {
  const aiServerBaseUrl = getAiServerApiBaseUrl();

  if (!SHOULD_REFRESH_POPULATION_ONLY && !SHOULD_CLEAR_HOUSING_SUMMARY_ONLY && !aiServerBaseUrl) {
    throw new Error('AI_SERVER_BASE_URL 환경변수를 설정해주세요.');
  }

  await AppDataSource.initialize();

  try {
    const regionRepository = AppDataSource.getRepository(Region);
    const summaryRepository = AppDataSource.getRepository(RegionSummary);
    const snapshotRepository = AppDataSource.getRepository(RegionSnapshot);
    if (SHOULD_REFRESH_POPULATION_ONLY) {
      await backfillPopulationSnapshots(snapshotRepository);
      return;
    }
    if (SHOULD_CLEAR_HOUSING_SUMMARY_ONLY) {
      await clearStoredHousingSummaries(snapshotRepository);
      return;
    }
    if (!aiServerBaseUrl) throw new Error('AI_SERVER_BASE_URL 환경변수를 설정해주세요.');
    if (SHOULD_REFRESH_AI_SUMMARY_ONLY) {
      await refreshAiCategorySummaries(aiServerBaseUrl, regionRepository, snapshotRepository);
      return;
    }
    const targetRegionCode = process.env.REGION_SNAPSHOT_REGION_CODE;
    const skipFeatureVersion = process.env.REGION_SNAPSHOT_SKIP_FEATURE_VERSION;
    const limit = Number(process.env.REGION_SNAPSHOT_LIMIT ?? 0);
    const completedRegionCodes = skipFeatureVersion
      ? new Set(
          (
            await snapshotRepository.find({
              where: { featureVersion: skipFeatureVersion },
              select: { regionCode: true },
            })
          ).map((snapshot) => snapshot.regionCode),
        )
      : new Set<string>();
    const regions = await regionRepository.find({
      where: { sidoCode: SEOUL_SIDO_CODE },
      order: { regionCode: 'ASC' },
    });
    const targetRegions = regions
      .filter(
        (region) =>
          (!targetRegionCode || region.regionCode === targetRegionCode) &&
          !completedRegionCodes.has(region.regionCode),
      )
      .slice(0, limit > 0 ? limit : regions.length);
    console.log(`region snapshot skipped_count=${completedRegionCodes.size}`);
    let savedCount = 0;
    let failedCount = 0;

    for (let index = 0; index < targetRegions.length; index += SNAPSHOT_FETCH_CONCURRENCY) {
      const regionChunk = targetRegions.slice(index, index + SNAPSHOT_FETCH_CONCURRENCY);
      const results = await Promise.all(
        regionChunk.map((region) =>
          saveRegionSnapshot(aiServerBaseUrl, region, snapshotRepository, summaryRepository),
        ),
      );

      savedCount += results.filter(Boolean).length;
      failedCount += results.filter((result) => !result).length;
      console.log(
        `region snapshot progress: ${Math.min(index + regionChunk.length, targetRegions.length)}/${targetRegions.length}`,
      );
    }

    console.log('===== region snapshots =====');
    console.log(`saved_count=${savedCount}`);
    console.log(`failed_count=${failedCount}`);
    console.log('============================');
  } finally {
    await AppDataSource.destroy();
  }
}

async function refreshAiCategorySummaries(
  aiServerBaseUrl: string,
  regionRepository: Repository<Region>,
  snapshotRepository: Repository<RegionSnapshot>,
): Promise<void> {
  const refreshId = process.env.REGION_SNAPSHOT_AI_SUMMARY_REFRESH_ID;
  const expectedDataVersion = process.env.REGION_SNAPSHOT_AI_SUMMARY_DATA_VERSION;
  if (!refreshId || !expectedDataVersion) {
    throw new Error('AI 요약 재적재에는 refresh ID와 data version이 필요합니다.');
  }

  const targetCode = process.env.REGION_SNAPSHOT_REGION_CODE;
  const limit = Number(process.env.REGION_SNAPSHOT_LIMIT ?? 0);
  const snapshots = await snapshotRepository.find({
    select: ['regionCode', 'analysisSnapshot'],
    order: { regionCode: 'ASC' },
  });
  const snapshotByCode = new Map(snapshots.map((snapshot) => [snapshot.regionCode, snapshot]));
  const regions = await regionRepository.find({
    where: { sidoCode: SEOUL_SIDO_CODE },
    order: { regionCode: 'ASC' },
  });
  const scopedRegions = regions.filter((region) => !targetCode || region.regionCode === targetCode);
  const pendingRegions = scopedRegions.filter(
    (region) =>
      !hasRefreshedCategorySummaries(
        snapshotByCode.get(region.regionCode)?.analysisSnapshot ?? null,
        refreshId,
        expectedDataVersion,
      ),
  );
  const targetRegions = pendingRegions.slice(0, limit > 0 ? limit : pendingRegions.length);
  console.log(
    `AI summary refresh target_count=${targetRegions.length} skipped_count=${scopedRegions.length - pendingRegions.length}`,
  );

  const failures: string[] = [];
  let savedCount = 0;
  let nextIndex = 0;
  let processedCount = 0;
  const retryCount = Math.max(
    1,
    Math.min(3, Number(process.env.REGION_SNAPSHOT_AI_SUMMARY_RETRY_COUNT ?? 3)),
  );
  const refreshRegion = async (region: Region): Promise<boolean> => {
    const existing = snapshotByCode.get(region.regionCode)?.analysisSnapshot ?? null;
    if (!existing) return false;

    const body = { categories: AI_SUMMARY_CATEGORIES };
    for (let attempt = 1; attempt <= retryCount; attempt += 1) {
      const response = await fetchPostJson(
        `${aiServerBaseUrl}/regions/${region.regionCode}/analysis-summaries`,
        body,
      );
      const updated = applyCategorySummaries(
        existing,
        response,
        region.regionCode,
        refreshId,
        expectedDataVersion,
      );
      if (updated) {
        await snapshotRepository.save({
          regionCode: region.regionCode,
          analysisSnapshot: updated,
        });
        return true;
      }
      console.warn(`AI summary refresh retry: ${region.regionCode} attempt=${attempt}`);
      if (attempt < retryCount) await new Promise((resolve) => setTimeout(resolve, attempt * 3000));
    }
    return false;
  };

  await Promise.all(
    Array.from({ length: Math.min(SNAPSHOT_FETCH_CONCURRENCY, targetRegions.length) }, async () => {
      while (nextIndex < targetRegions.length) {
        const region = targetRegions[nextIndex++];
        let success = false;
        try {
          success = await refreshRegion(region);
        } catch (error) {
          console.warn(`AI summary refresh failed: ${region.regionCode}`, error);
        }
        if (success) savedCount += 1;
        else failures.push(region.regionCode);
        processedCount += 1;
        if (processedCount % 10 === 0 || processedCount === targetRegions.length) {
          console.log(
            `AI summary refresh progress: ${processedCount}/${targetRegions.length} saved=${savedCount} failed=${failures.length}`,
          );
        }
      }
    }),
  );

  console.log(`AI summary refresh saved_count=${savedCount} failed_count=${failures.length}`);
  if (failures.length > 0) {
    throw new Error(`AI summary refresh incomplete: ${failures.join(',')}`);
  }
}

async function clearStoredHousingSummaries(
  snapshotRepository: Repository<RegionSnapshot>,
): Promise<void> {
  const snapshots = await snapshotRepository.find({
    select: ['regionCode', 'analysisSnapshot'],
    order: { regionCode: 'ASC' },
  });
  const targetCode = process.env.REGION_SNAPSHOT_REGION_CODE;
  const targetSnapshots = snapshots.filter(
    (snapshot) =>
      snapshot.regionCode.startsWith(SEOUL_SIDO_CODE) &&
      (!targetCode || snapshot.regionCode === targetCode),
  );
  const missing: string[] = [];
  let savedCount = 0;

  for (const snapshot of targetSnapshots) {
    if (!snapshot.analysisSnapshot?.housing) {
      missing.push(snapshot.regionCode);
      continue;
    }

    await snapshotRepository.save({
      regionCode: snapshot.regionCode,
      analysisSnapshot: withoutHousingSummaries(snapshot.analysisSnapshot),
    });
    savedCount += 1;
    if (savedCount % 100 === 0) {
      console.log(`housing summary cleanup progress: ${savedCount}/${targetSnapshots.length}`);
    }
  }

  console.log(`housing summary cleanup saved_count=${savedCount} missing_count=${missing.length}`);
  if (targetSnapshots.length === 0 || missing.length > 0) {
    throw new Error(`housing summary cleanup incomplete: ${missing.join(',') || 'no targets'}`);
  }
}

async function backfillPopulationSnapshots(
  snapshotRepository: Repository<RegionSnapshot>,
): Promise<void> {
  const snapshots = await snapshotRepository.find({
    select: ['regionCode', 'populationSnapshot', 'percentileSnapshot', 'analysisSnapshot'],
    order: { regionCode: 'ASC' },
  });
  const targetCode = process.env.REGION_SNAPSHOT_REGION_CODE;
  const targetSnapshots = snapshots.filter(
    (snapshot) =>
      snapshot.regionCode.startsWith(SEOUL_SIDO_CODE) &&
      (!targetCode || snapshot.regionCode === targetCode),
  );
  const failures: string[] = [];
  let savedCount = 0;

  for (const snapshot of targetSnapshots) {
    const population = buildPopulationSnapshot(
      snapshot.populationSnapshot,
      snapshot.percentileSnapshot,
    );
    const ageGroups = population?.age_groups as PopulationAgeGroup[] | undefined;
    const domesticRatio = toNullableNumber(population?.domestic_ratio);
    const foreignRatio = toNullableNumber(population?.foreign_ratio);
    const analysis = snapshot.analysisSnapshot;
    const demographicsAnalysis = analysis?.demographics as RegionSnapshotJson | undefined;

    if (
      !population ||
      !ageGroups ||
      ageGroups.length !== 5 ||
      domesticRatio === null ||
      foreignRatio === null ||
      !analysis ||
      !demographicsAnalysis
    ) {
      failures.push(snapshot.regionCode);
      continue;
    }

    const currentDemographics = (demographicsAnalysis.demographics ?? {}) as RegionSnapshotJson;
    await snapshotRepository.save({
      regionCode: snapshot.regionCode,
      populationSnapshot: population,
      analysisSnapshot: {
        ...analysis,
        demographics: {
          ...demographicsAnalysis,
          demographics: {
            ...currentDemographics,
            age_groups: ageGroups,
            domestic_ratio: domesticRatio,
            foreign_ratio: foreignRatio,
            foreign_resident_ratio: foreignRatio,
          },
        },
      },
    });
    savedCount += 1;
    if (savedCount % 50 === 0) {
      console.log(`population snapshot progress: ${savedCount}/${targetSnapshots.length}`);
    }
  }

  console.log(`population snapshot saved_count=${savedCount} failed_count=${failures.length}`);
  if (failures.length > 0 || targetSnapshots.length === 0) {
    throw new Error(`population snapshot incomplete: ${failures.join(',') || 'no target regions'}`);
  }
}

async function saveRegionSnapshot(
  aiServerBaseUrl: string,
  region: Region,
  snapshotRepository: Repository<RegionSnapshot>,
  summaryRepository: Repository<RegionSummary>,
): Promise<boolean> {
  const existingSnapshot = await snapshotRepository.findOne({
    where: { regionCode: region.regionCode },
    select: [
      'featureSnapshot',
      'comparisonSnapshot',
      'percentileSnapshot',
      'housingSnapshot',
      'populationSnapshot',
      'recommendationSnapshot',
      'analysisSnapshot',
    ],
  });
  const payload = await fetchRegionSnapshot(aiServerBaseUrl, region.regionCode, existingSnapshot);

  if (payload.summaryAvailable === false) {
    console.warn(`region snapshot skipped: ${region.regionCode} monthly summary unavailable`);
    return false;
  }

  if (!SHOULD_REFRESH_FEATURE_ONLY && !SHOULD_REFRESH_DETAIL_ONLY) {
    const complete = await enrichContractSnapshots(
      aiServerBaseUrl,
      region.regionCode,
      payload,
      existingSnapshot,
    );
    if (!complete) {
      console.warn(`region snapshot skipped: ${region.regionCode} contract data unavailable`);
      return false;
    }
  }

  if (!payload.feature) {
    return false;
  }

  if (SHOULD_REFRESH_HOUSING_ONLY && !payload.housing) {
    return false;
  }

  if (SHOULD_REFRESH_DETAIL_ONLY && !payload.comparison) {
    return false;
  }

  if (SHOULD_REFRESH_RECOMMENDATION_ONLY && !payload.recommendation) {
    return false;
  }

  const feature = payload.feature as AiFeatureSnapshot;
  const featureVersion = feature.data_version ?? feature.feature_version ?? null;
  const modelVersion = feature.model_version ?? null;
  payload.population = buildPopulationSnapshot(payload.population, payload.percentile);

  await snapshotRepository.save({
    regionCode: region.regionCode,
    featureVersion,
    modelVersion,
    featureSnapshot: payload.feature,
    comparisonSnapshot: payload.comparison,
    percentileSnapshot: payload.percentile,
    housingSnapshot: payload.housing,
    populationSnapshot: payload.population,
    recommendationSnapshot: payload.recommendation,
    analysisSnapshot: payload.analysis,
  });
  await summaryRepository.upsert(
    {
      regionCode: region.regionCode,
      summary: null,
      noiseScore: toScore(feature.noise_score),
      safetyScore: toScore(feature.safety_score),
      convenienceScore: toScore(feature.convenience_score),
      trafficScore: toScore(feature.traffic_score),
      baseScore: toScore(feature.base_score),
      featureVersion: featureVersion ?? 'v1',
      modelVersion,
    },
    ['regionCode'],
  );

  return true;
}

async function enrichContractSnapshots(
  aiServerBaseUrl: string,
  regionCode: string,
  payload: SnapshotPayload,
  existing: RegionSnapshot | null,
): Promise<boolean> {
  if (!payload.feature) return false;
  if (
    SHOULD_REFRESH_HOUSING_ONLY ||
    (!SHOULD_REFRESH_AI_SUMMARY_ONLY && !SHOULD_REFRESH_RECOMMENDATION_ONLY)
  ) {
    const jeonse = await fetchJson(
      `${aiServerBaseUrl}/regions/${regionCode}/housing/visualization?contract_type=jeonse`,
    );
    if (!payload.housing || !jeonse) return false;
    payload.housing = { monthly: payload.housing, jeonse };
  }
  if (
    SHOULD_REFRESH_RECOMMENDATION_ONLY ||
    (!SHOULD_REFRESH_AI_SUMMARY_ONLY && !SHOULD_REFRESH_HOUSING_ONLY)
  ) {
    const jeonse = await fetchJson(
      `${aiServerBaseUrl}/regions/${regionCode}/recommendations?contract_type=jeonse`,
    );
    if (!payload.recommendation || !jeonse) return false;
    payload.recommendation = { monthly: payload.recommendation, jeonse };
  }
  const housingPair = payload.housing ?? existing?.housingSnapshot ?? null;
  const monthlyHousing = (housingPair?.monthly ?? housingPair) as RegionSnapshotJson | null;
  const jeonseHousing = (housingPair?.jeonse ?? null) as RegionSnapshotJson | null;
  if (payload.analysis) {
    payload.analysis.housing = {
      monthly: buildHousingAnalysis(payload.feature, monthlyHousing, 'monthly'),
      jeonse: buildHousingAnalysis(payload.feature, jeonseHousing, 'jeonse'),
    };
  }
  return true;
}

async function fetchRegionSnapshot(
  aiServerBaseUrl: string,
  regionCode: string,
  existingSnapshot: RegionSnapshot | null,
): Promise<SnapshotPayload> {
  if (SHOULD_REFRESH_HOUSING_ONLY) {
    const feature =
      existingSnapshot?.featureSnapshot ??
      (await fetchJson(`${aiServerBaseUrl}/regions/${regionCode}/features`));

    if (!feature) {
      return {
        feature: null,
        comparison: null,
        percentile: null,
        housing: null,
        population: null,
        recommendation: null,
        analysis: null,
      };
    }

    const housing = await fetchJson(
      `${aiServerBaseUrl}/regions/${regionCode}/housing/visualization?contract_type=${AI_CONTRACT_TYPE}`,
    );

    return {
      feature,
      comparison: existingSnapshot?.comparisonSnapshot ?? null,
      percentile: existingSnapshot?.percentileSnapshot ?? null,
      housing,
      population: existingSnapshot?.populationSnapshot ?? null,
      recommendation: existingSnapshot?.recommendationSnapshot ?? null,
      analysis: buildAnalysisSnapshot(
        feature,
        existingSnapshot?.comparisonSnapshot ?? null,
        existingSnapshot?.percentileSnapshot ?? null,
        housing,
        existingSnapshot?.populationSnapshot ?? null,
        null,
        existingSnapshot?.analysisSnapshot ?? null,
      ),
    };
  }

  if (SHOULD_REFRESH_DETAIL_ONLY) {
    const feature =
      existingSnapshot?.featureSnapshot ??
      (await fetchJson(`${aiServerBaseUrl}/regions/${regionCode}/features`));

    if (!feature) {
      return {
        feature: null,
        comparison: null,
        percentile: null,
        housing: null,
        population: null,
        recommendation: null,
        analysis: null,
      };
    }

    const comparison = await fetchRegionDetail(aiServerBaseUrl, regionCode);

    return {
      feature,
      comparison,
      percentile: existingSnapshot?.percentileSnapshot ?? null,
      housing: existingSnapshot?.housingSnapshot ?? null,
      population: existingSnapshot?.populationSnapshot ?? null,
      recommendation: existingSnapshot?.recommendationSnapshot ?? null,
      analysis: buildAnalysisSnapshot(
        feature,
        comparison,
        existingSnapshot?.percentileSnapshot ?? null,
        existingSnapshot?.housingSnapshot ?? null,
        existingSnapshot?.populationSnapshot ?? null,
        null,
        existingSnapshot?.analysisSnapshot ?? null,
      ),
    };
  }

  if (SHOULD_REFRESH_RECOMMENDATION_ONLY) {
    const feature =
      existingSnapshot?.featureSnapshot ??
      (await fetchJson(`${aiServerBaseUrl}/regions/${regionCode}/features`));

    if (!feature) {
      return {
        feature: null,
        comparison: null,
        percentile: null,
        housing: null,
        population: null,
        recommendation: null,
        analysis: null,
      };
    }

    const recommendation = await fetchJson(
      `${aiServerBaseUrl}/regions/${regionCode}/recommendations?contract_type=${AI_CONTRACT_TYPE}`,
    );

    return {
      feature,
      comparison: existingSnapshot?.comparisonSnapshot ?? null,
      percentile: existingSnapshot?.percentileSnapshot ?? null,
      housing: existingSnapshot?.housingSnapshot ?? null,
      population: existingSnapshot?.populationSnapshot ?? null,
      recommendation,
      analysis: buildAnalysisSnapshot(
        feature,
        existingSnapshot?.comparisonSnapshot ?? null,
        existingSnapshot?.percentileSnapshot ?? null,
        existingSnapshot?.housingSnapshot ?? null,
        existingSnapshot?.populationSnapshot ?? null,
        null,
        existingSnapshot?.analysisSnapshot ?? null,
      ),
    };
  }

  const feature = await fetchJson(`${aiServerBaseUrl}/regions/${regionCode}/features`);

  if (!feature) {
    return {
      feature: null,
      comparison: null,
      percentile: null,
      housing: null,
      population: null,
      recommendation: null,
      analysis: null,
    };
  }

  if (SHOULD_REFRESH_FEATURE_ONLY) {
    return {
      feature,
      comparison: existingSnapshot?.comparisonSnapshot ?? null,
      percentile: existingSnapshot?.percentileSnapshot ?? null,
      housing: existingSnapshot?.housingSnapshot ?? null,
      population: existingSnapshot?.populationSnapshot ?? null,
      recommendation: existingSnapshot?.recommendationSnapshot ?? null,
      analysis: buildAnalysisSnapshot(
        feature,
        existingSnapshot?.comparisonSnapshot ?? null,
        existingSnapshot?.percentileSnapshot ?? null,
        existingSnapshot?.housingSnapshot ?? null,
        existingSnapshot?.populationSnapshot ?? null,
        null,
        existingSnapshot?.analysisSnapshot ?? null,
      ),
    };
  }

  const [comparison, percentile, housing, population, recommendation, aiSummary] =
    await Promise.all([
      fetchRegionDetail(aiServerBaseUrl, regionCode),
      fetchJson(`${aiServerBaseUrl}/regions/${regionCode}/percentiles`),
      fetchJson(
        `${aiServerBaseUrl}/regions/${regionCode}/housing/visualization?contract_type=${AI_CONTRACT_TYPE}`,
      ),
      fetchJson(`${aiServerBaseUrl}/regions/${regionCode}/population/visualization`),
      fetchJson(
        `${aiServerBaseUrl}/regions/${regionCode}/recommendations?contract_type=${AI_CONTRACT_TYPE}`,
      ),
      SHOULD_REFRESH_AI_SUMMARY ? fetchSingleRegionSummary(aiServerBaseUrl, regionCode) : null,
    ]);

  return {
    feature,
    summaryAvailable: !SHOULD_REFRESH_AI_SUMMARY || aiSummary !== null,
    comparison,
    percentile,
    housing,
    population,
    recommendation,
    analysis: buildAnalysisSnapshot(
      feature,
      comparison,
      percentile,
      housing,
      population,
      aiSummary,
      existingSnapshot?.analysisSnapshot ?? null,
    ),
  };
}

async function fetchSingleRegionSummary(
  aiServerBaseUrl: string,
  regionCode: string,
): Promise<RegionSnapshotJson | null> {
  const body = {
    categories: AI_SUMMARY_CATEGORIES,
  };

  return fetchPostJson(`${aiServerBaseUrl}/regions/${regionCode}/analysis-summaries`, body);
}

function buildAnalysisSnapshot(
  feature: RegionSnapshotJson,
  comparison: RegionSnapshotJson | null,
  percentile: RegionSnapshotJson | null,
  housing: RegionSnapshotJson | null,
  population: RegionSnapshotJson | null,
  aiSummary: RegionSnapshotJson | null,
  existingAnalysis: RegionSnapshotJson | null,
): RegionSnapshotJson {
  const summaryDescriptions = buildSummaryDescriptionMap(aiSummary, existingAnalysis);

  return {
    ...(aiSummary &&
    typeof aiSummary.summary_version === 'string' &&
    typeof aiSummary.data_version === 'string'
      ? {
          ai_summary_refresh_id: aiSummary.summary_version,
          ai_summary_data_version: aiSummary.data_version,
          ai_summary_refreshed_at: new Date().toISOString(),
        }
      : aiSummary === null && existingAnalysis?.ai_summary_refresh_id
        ? {
            ai_summary_refresh_id: existingAnalysis.ai_summary_refresh_id,
            ai_summary_data_version: existingAnalysis.ai_summary_data_version,
            ai_summary_refreshed_at: existingAnalysis.ai_summary_refreshed_at,
          }
        : {}),
    ...Object.fromEntries(
      ANALYSIS_SCORE_CATEGORIES.map((category) => [
        category,
        buildScoreAnalysis(
          category,
          feature,
          comparison,
          percentile,
          summaryDescriptions[category],
          aiSummary
            ? getAiCategoryMentionedMetrics(aiSummary, category)
            : getExistingSummaryMentionedMetrics(existingAnalysis, category),
        ),
      ]),
    ),
    housing: buildHousingAnalysis(feature, housing, 'monthly'),
    demographics: buildDemographicsAnalysis(
      feature,
      percentile,
      population,
      summaryDescriptions.demographics,
      aiSummary
        ? getAiCategoryMentionedMetrics(aiSummary, 'demographics')
        : getExistingSummaryMentionedMetrics(existingAnalysis, 'demographics'),
    ),
  };
}

function buildScoreAnalysis(
  category: string,
  feature: RegionSnapshotJson,
  comparison: RegionSnapshotJson | null,
  percentile: RegionSnapshotJson | null,
  summaryDescription: string | null,
  mentionedMetrics: string[],
): RegionSnapshotJson {
  const scoreKey = `${category}_score`;
  const categoryPercentile = findPercentileCategory(percentile, category);

  return {
    region_code: feature.region_code,
    region_name: feature.region_name,
    sigungu_code: comparison?.sigungu_code ?? null,
    sigungu_name: comparison?.sigungu_name ?? null,
    sido_code: SEOUL_SIDO_CODE,
    sido_name: '서울특별시',
    category,
    data_version:
      percentile?.calculation_version ??
      categoryPercentile?.feature_version ??
      comparison?.feature_version ??
      feature.data_version ??
      null,
    score:
      getComparisonScore(comparison, category, 'region') ?? toNullableNumber(feature[scoreKey]),
    percentile: toDisplayPercentile(categoryPercentile),
    comparison: {
      region_average: getComparisonScore(comparison, category, 'region'),
      sigungu_average: getComparisonScore(comparison, category, 'sigungu'),
      sido_average: getComparisonScore(comparison, category, 'seoul'),
    },
    metrics: findPercentileMetrics(percentile, category).map((metric) => ({
      metric_key: metric.metric_key,
      display_name: metric.display_name,
      unit: metric.unit ?? null,
      display_value: metric.display_value ?? null,
      top_percent: metric.top_percent ?? null,
      percentile_label: metric.percentile_label === '하위' ? 'bottom' : 'top',
      display_percent: metric.display_percent ?? null,
      percentile: toDisplayPercentile(metric),
      tooltip_key: metric.metric_key,
      description: metric.direction ?? null,
    })),
    summary: {
      description: summaryDescription,
      mentioned_metrics: mentionedMetrics,
    },
    housing_cost_by_housing_type: [],
    demographics: null,
  };
}

async function fetchRegionDetail(
  aiServerBaseUrl: string,
  regionCode: string,
): Promise<RegionSnapshotJson | null> {
  return fetchJson(`${aiServerBaseUrl}/regions/${regionCode}/detail`);
}

function getComparisonScore(
  comparison: RegionSnapshotJson | null,
  category: string,
  scope: 'region' | 'sigungu' | 'seoul',
): number | null {
  const detailScorePathMap = {
    region: 'region_score',
    sigungu: 'sigungu_average_score',
    seoul: 'seoul_average_score',
  } as const;

  return getNestedNumber(comparison, ['scores', category, detailScorePathMap[scope]]);
}

function buildHousingAnalysis(
  feature: RegionSnapshotJson,
  housing: RegionSnapshotJson | null,
  contractType: 'jeonse' | 'monthly' = 'monthly',
): RegionSnapshotJson {
  const dataPeriodStart = toNullableString(housing?.data_period_start);
  const dataPeriodEnd = toNullableString(housing?.data_period_end);
  const rentByHousingType = [
    {
      housing_type: 'villa',
      average_value: getNestedNumber(housing, ['housing', 'rowhouse', 'value']),
      seoul_average_value: getNestedNumber(housing, ['seoul_average', 'rowhouse']),
    },
    {
      housing_type: 'officetel',
      average_value: getNestedNumber(housing, ['housing', 'officetel', 'value']),
      seoul_average_value: getNestedNumber(housing, ['seoul_average', 'officetel']),
    },
    {
      housing_type: 'apartment',
      average_value: getNestedNumber(housing, ['housing', 'apartment', 'value']),
      seoul_average_value: getNestedNumber(housing, ['seoul_average', 'apartment']),
    },
  ];

  return {
    region_code: feature.region_code,
    region_name: feature.region_name,
    sido_code: SEOUL_SIDO_CODE,
    sido_name: '서울특별시',
    category: 'housing',
    data_version:
      feature.data_version ??
      (dataPeriodStart && dataPeriodEnd ? `${dataPeriodStart}~${dataPeriodEnd}` : null),
    score: null,
    percentile: null,
    comparison: {
      region_average: calculateAverageRent(rentByHousingType, 'average_value'),
      sigungu_average: null,
      sido_average: calculateAverageRent(rentByHousingType, 'seoul_average_value'),
    },
    metrics: [
      {
        name: `연립다세대 평균 ${contractType === 'jeonse' ? '전세금' : '월세'}`,
        unit: contractType === 'jeonse' ? '억원' : '만원/월',
        value: getNestedNumber(housing, ['housing', 'rowhouse', 'value']),
      },
      {
        name: `오피스텔 평균 ${contractType === 'jeonse' ? '전세금' : '월세'}`,
        unit: contractType === 'jeonse' ? '억원' : '만원/월',
        value: getNestedNumber(housing, ['housing', 'officetel', 'value']),
      },
      {
        name: `아파트 평균 ${contractType === 'jeonse' ? '전세금' : '월세'}`,
        unit: contractType === 'jeonse' ? '억원' : '만원/월',
        value: getNestedNumber(housing, ['housing', 'apartment', 'value']),
      },
    ],
    summary: {
      description: null,
      mentioned_metrics: [],
    },
    housing_cost: {
      contract_type: contractType,
      value: calculateAverageRent(rentByHousingType, 'average_value'),
      unit: contractType === 'jeonse' ? '억원' : '만원/월',
    },
    housing_cost_by_housing_type: rentByHousingType,
    demographics: null,
  };
}

function buildDemographicsAnalysis(
  feature: RegionSnapshotJson,
  percentile: RegionSnapshotJson | null,
  population: RegionSnapshotJson | null,
  summaryDescription: string | null,
  mentionedMetrics: string[],
): RegionSnapshotJson {
  const ageGroups = buildPopulationSnapshot(population, percentile)?.age_groups ?? [];
  return {
    region_code: population?.region_code ?? feature.region_code,
    region_name: population?.region_name ?? feature.region_name,
    sido_code: SEOUL_SIDO_CODE,
    sido_name: '서울특별시',
    category: 'demographics',
    data_version: population?.data_version ?? percentile?.calculation_version ?? null,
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
        value: toNullableNumber(population?.domestic_ratio),
        tooltip_key: 'domestic_ratio',
      },
      {
        name: '외국인 비율',
        unit: '%',
        value: toNullableNumber(population?.foreign_ratio),
        tooltip_key: 'foreign_ratio',
      },
      ...findPercentileMetrics(percentile, 'population').map((metric) => ({
        name: metric.display_name ?? metric.metric_key ?? null,
        unit: metric.unit ?? null,
        value: metric.display_value ?? null,
        percentile: toDisplayPercentile(metric),
        tooltip_key: metric.metric_key,
        description: metric.direction ?? null,
      })),
    ],
    summary: {
      description: summaryDescription,
      mentioned_metrics: mentionedMetrics,
    },
    housing_cost_by_housing_type: [],
    demographics: {
      age_groups: ageGroups,
      total: toNullableNumber(population?.total),
      domestic: toNullableNumber(population?.domestic),
      foreign: toNullableNumber(population?.foreign),
      domestic_ratio: toNullableNumber(population?.domestic_ratio),
      foreign_ratio: toNullableNumber(population?.foreign_ratio),
      foreign_resident_ratio: toNullableNumber(population?.foreign_ratio),
      single_household_ratio: null,
    },
  };
}

function buildSummaryDescriptionMap(
  aiSummary: RegionSnapshotJson | null,
  existingAnalysis: RegionSnapshotJson | null,
): Record<string, string | null> {
  return {
    traffic:
      getAiCategorySummaryDescription(aiSummary, 'traffic') ??
      getExistingSummaryDescription(existingAnalysis, 'traffic'),
    convenience:
      getAiCategorySummaryDescription(aiSummary, 'convenience') ??
      getExistingSummaryDescription(existingAnalysis, 'convenience'),
    safety:
      getAiCategorySummaryDescription(aiSummary, 'safety') ??
      getExistingSummaryDescription(existingAnalysis, 'safety'),
    noise:
      getAiCategorySummaryDescription(aiSummary, 'noise') ??
      getExistingSummaryDescription(existingAnalysis, 'noise'),
    housing: null,
    demographics:
      getAiCategorySummaryDescription(aiSummary, 'demographics') ??
      getExistingSummaryDescription(existingAnalysis, 'demographics'),
  };
}

function getAiCategorySummaryDescription(
  aiSummary: RegionSnapshotJson | null,
  category: string,
): string | null {
  const summaryMap = aiSummary?.summaries;
  if (summaryMap && typeof summaryMap === 'object' && !Array.isArray(summaryMap)) {
    const item = (summaryMap as Record<string, unknown>)[category];
    if (item && typeof item === 'object') {
      return toNullableString((item as AiCategorySummary).summary);
    }
  }

  const summaries = Array.isArray(aiSummary?.summaries) ? aiSummary.summaries : [];
  const summary = summaries.find(
    (item): item is AiCategorySummary =>
      typeof item === 'object' &&
      item !== null &&
      (item as { category_key?: unknown }).category_key === category,
  );

  if (summary?.available === false) {
    return toNullableString(summary.summary);
  }

  return toNullableString(summary?.summary);
}

function getAiCategoryMentionedMetrics(
  aiSummary: RegionSnapshotJson | null,
  category: string,
): string[] {
  const summaryMap = aiSummary?.summaries;
  const items: unknown[] = Array.isArray(summaryMap) ? (summaryMap as unknown[]) : [];
  const item: unknown = Array.isArray(summaryMap)
    ? items.find(
        (entry) =>
          entry &&
          typeof entry === 'object' &&
          (entry as AiCategorySummary).category_key === category,
      )
    : summaryMap && typeof summaryMap === 'object'
      ? (summaryMap as Record<string, unknown>)[category]
      : null;
  if (!item || typeof item !== 'object') return [];
  const metrics = (item as AiCategorySummary).mentioned_metrics;
  return Array.isArray(metrics)
    ? metrics.filter((metric): metric is string => typeof metric === 'string')
    : [];
}

function getExistingSummaryMentionedMetrics(
  existingAnalysis: RegionSnapshotJson | null,
  category: string,
): string[] {
  const metrics = getNestedValue(existingAnalysis, [category, 'summary', 'mentioned_metrics']);
  return Array.isArray(metrics)
    ? metrics.filter((metric): metric is string => typeof metric === 'string')
    : [];
}

function toDisplayPercentile(
  value: PercentileCategorySnapshot | PercentileMetricSnapshot | null,
): { top_percent: number; percentile_label: 'top' | 'bottom'; display_percent: number } | null {
  if (!value) return null;
  if (value.top_percent === null || value.top_percent === undefined) return null;
  const label = value.percentile_label === '하위' ? 'bottom' : 'top';
  return {
    top_percent: value.top_percent,
    percentile_label: label,
    display_percent:
      value.display_percent ??
      Math.max(
        1,
        Math.min(50, Math.round(label === 'bottom' ? 100 - value.top_percent : value.top_percent)),
      ),
  };
}

function getExistingSummaryDescription(
  existingAnalysis: RegionSnapshotJson | null,
  category: string,
): string | null {
  return toNullableString(getNestedValue(existingAnalysis, [category, 'summary', 'description']));
}

function findPercentileCategory(
  percentile: RegionSnapshotJson | null,
  category: string,
): PercentileCategorySnapshot | null {
  const categories: unknown[] = Array.isArray(percentile?.categories) ? percentile.categories : [];

  return (
    categories.find(
      (item): item is PercentileCategorySnapshot =>
        typeof item === 'object' &&
        item !== null &&
        (item as { category_key?: unknown }).category_key === category,
    ) ?? null
  );
}

function findPercentileMetrics(
  percentile: RegionSnapshotJson | null,
  category: string,
): PercentileMetricSnapshot[] {
  const metrics: unknown[] = Array.isArray(percentile?.metrics) ? percentile.metrics : [];

  return metrics.filter(
    (item): item is PercentileMetricSnapshot =>
      typeof item === 'object' &&
      item !== null &&
      (item as { category_key?: unknown }).category_key === category,
  );
}

function getNestedNumber(value: RegionSnapshotJson | null, path: string[]): number | null {
  return toNullableNumber(getNestedValue(value, path));
}

function getNestedValue(value: RegionSnapshotJson | null, path: string[]): unknown {
  return path.reduce<unknown>((current, key) => {
    if (!current || typeof current !== 'object') {
      return null;
    }

    return (current as Record<string, unknown>)[key];
  }, value);
}

function calculateAverageRent(rentByHousingType: RegionSnapshotJson[], key: string): number | null {
  const rents = rentByHousingType
    .map((rent) => toNullableNumber(rent[key]))
    .filter((rent): rent is number => rent !== null);

  if (rents.length === 0) {
    return null;
  }

  const averageRent = rents.reduce((sum, rent) => sum + rent, 0) / rents.length;

  return Math.round(averageRent * 100) / 100;
}

async function fetchJson(url: string): Promise<RegionSnapshotJson | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SNAPSHOT_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
    });

    if (!response.ok) return null;

    return (await response.json()) as RegionSnapshotJson;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchPostJson(
  url: string,
  body: RegionSnapshotJson,
): Promise<RegionSnapshotJson | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SNAPSHOT_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      console.warn(
        `region summary request failed: ${new URL(url).pathname} contract=${String(body.contract_type)} status=${response.status}`,
      );
      return null;
    }

    return (await response.json()) as RegionSnapshotJson;
  } catch (error) {
    console.warn(
      `region summary request failed: ${new URL(url).pathname} contract=${String(body.contract_type)} error=${error instanceof Error ? error.name : String(error)}`,
    );
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function toScore(value: number | null | undefined): number {
  return value ?? 0;
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  const numberValue = Number(value);

  return Number.isNaN(numberValue) ? null : numberValue;
}

function toNullableString(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0) {
    return null;
  }

  return value;
}

function getAiServerApiBaseUrl(): string | null {
  const aiServerBaseUrl = process.env.AI_SERVER_BASE_URL?.replace(/\/$/g, '');

  if (!aiServerBaseUrl) {
    return null;
  }

  return /\/api\/v\d+$/i.test(aiServerBaseUrl) ? aiServerBaseUrl : `${aiServerBaseUrl}/api/v1`;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
