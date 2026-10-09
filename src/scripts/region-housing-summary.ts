import { RegionSnapshotJson } from '../region/entities/region-snapshot.entity';

function withoutSummary(analysis: RegionSnapshotJson): RegionSnapshotJson {
  return {
    ...analysis,
    summary: {
      description: null,
      mentioned_metrics: [],
    },
  };
}

export function withoutHousingSummaries(analysisSnapshot: RegionSnapshotJson): RegionSnapshotJson {
  const housing = analysisSnapshot.housing;
  if (!housing || typeof housing !== 'object' || Array.isArray(housing)) {
    return analysisSnapshot;
  }

  const housingSnapshot = housing as RegionSnapshotJson;
  const monthly = housingSnapshot.monthly;
  const jeonse = housingSnapshot.jeonse;
  if (monthly || jeonse) {
    return {
      ...analysisSnapshot,
      housing: {
        ...housingSnapshot,
        ...(monthly && typeof monthly === 'object' && !Array.isArray(monthly)
          ? { monthly: withoutSummary(monthly as RegionSnapshotJson) }
          : {}),
        ...(jeonse && typeof jeonse === 'object' && !Array.isArray(jeonse)
          ? { jeonse: withoutSummary(jeonse as RegionSnapshotJson) }
          : {}),
      },
    };
  }

  return { ...analysisSnapshot, housing: withoutSummary(housingSnapshot) };
}
