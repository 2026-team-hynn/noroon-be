import { RegionSnapshotJson } from '../region/entities/region-snapshot.entity';

export const AI_SUMMARY_CATEGORIES = [
  'convenience',
  'safety',
  'noise',
  'demographics',
  'traffic',
] as const;

export function hasRefreshedCategorySummaries(
  analysis: RegionSnapshotJson | null,
  refreshId: string,
  expectedDataVersion: string,
): boolean {
  return (
    analysis?.ai_summary_refresh_id === refreshId &&
    analysis.ai_summary_data_version === expectedDataVersion &&
    AI_SUMMARY_CATEGORIES.every((category) => {
      const item = analysis[category];
      if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
      const summary = (item as RegionSnapshotJson).summary;
      return (
        !!summary &&
        typeof summary === 'object' &&
        !Array.isArray(summary) &&
        typeof (summary as RegionSnapshotJson).description === 'string'
      );
    })
  );
}

export function applyCategorySummaries(
  analysis: RegionSnapshotJson | null,
  response: RegionSnapshotJson | null,
  regionCode: string,
  refreshId: string,
  expectedDataVersion: string,
): RegionSnapshotJson | null {
  if (
    !analysis ||
    !response ||
    response.region_code !== regionCode ||
    (response.contract_type !== undefined && response.contract_type !== 'monthly') ||
    (response.summary_version !== undefined && response.summary_version !== refreshId) ||
    response.data_version !== expectedDataVersion ||
    !response.summaries ||
    typeof response.summaries !== 'object' ||
    Array.isArray(response.summaries)
  ) {
    return null;
  }

  const summaries = response.summaries as RegionSnapshotJson;
  const result: RegionSnapshotJson = { ...analysis };
  for (const category of AI_SUMMARY_CATEGORIES) {
    const current = analysis[category];
    const next = summaries[category];
    if (
      !current ||
      typeof current !== 'object' ||
      Array.isArray(current) ||
      !next ||
      typeof next !== 'object' ||
      Array.isArray(next)
    ) {
      return null;
    }

    const item = next as RegionSnapshotJson;
    if (
      typeof item.summary !== 'string' ||
      item.summary.trim().length === 0 ||
      !Array.isArray(item.mentioned_metrics) ||
      !item.mentioned_metrics.every((key) => typeof key === 'string')
    ) {
      return null;
    }

    result[category] = {
      ...(current as RegionSnapshotJson),
      summary: {
        description: item.summary,
        mentioned_metrics: item.mentioned_metrics,
        data_warning: item.data_warning === true,
      },
    };
  }

  result.ai_summary_refresh_id = refreshId;
  result.ai_summary_data_version = expectedDataVersion;
  result.ai_summary_refreshed_at = new Date().toISOString();
  return result;
}
