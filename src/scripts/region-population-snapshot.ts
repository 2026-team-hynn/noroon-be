import { RegionSnapshotJson } from '../region/entities/region-snapshot.entity';

const AGE_GROUP_METRICS = [
  ['population_age_under_20_ratio', '10대 이하'],
  ['population_age_20_39_ratio', '20·30대'],
  ['population_age_40_59_ratio', '40·50대'],
  ['population_age_60_79_ratio', '60·70대'],
  ['population_age_80_plus_ratio', '80대 이상'],
] as const;

export interface PopulationAgeGroup {
  label: string;
  ratio: number;
}

export function buildPopulationSnapshot(
  population: RegionSnapshotJson | null,
  percentile: RegionSnapshotJson | null,
): RegionSnapshotJson | null {
  if (!population) return null;

  const metrics: unknown[] = Array.isArray(percentile?.metrics) ? percentile.metrics : [];
  const ageGroups = AGE_GROUP_METRICS.map(([key, label]) => {
    const metric = metrics.find(
      (item): item is RegionSnapshotJson =>
        typeof item === 'object' &&
        item !== null &&
        (item as RegionSnapshotJson).category_key === 'population' &&
        (item as RegionSnapshotJson).metric_key === key,
    );
    const value = metric?.display_value;
    const ratio = value === null || value === undefined ? NaN : Number(value);

    return Number.isFinite(ratio) && ratio >= 0 && ratio <= 100 ? { label, ratio } : null;
  });

  return {
    ...population,
    age_groups: ageGroups.every((group) => group !== null) ? ageGroups : [],
  };
}
