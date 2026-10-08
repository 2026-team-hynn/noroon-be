import { ContractType } from './housing-contract';

export type SnapshotRecord = Record<string, unknown>;

/** Legacy unkeyed snapshots describe monthly rent only. Never reuse them for jeonse. */
export function selectContractSnapshot(
  snapshot: SnapshotRecord | null | undefined,
  contractType: ContractType,
): SnapshotRecord | null {
  if (!snapshot) return null;
  if ('jeonse' in snapshot || 'monthly' in snapshot) {
    const selected = snapshot[contractType];
    return selected && typeof selected === 'object' && !Array.isArray(selected)
      ? (selected as SnapshotRecord)
      : null;
  }
  return contractType === 'monthly' ? snapshot : null;
}

export function averageHousingValue(snapshot: SnapshotRecord | null | undefined): number | null {
  const housing = snapshot?.housing as SnapshotRecord | undefined;
  const values = ['rowhouse', 'officetel', 'apartment']
    .map((type) => housing?.[type] as SnapshotRecord | undefined)
    .filter((item) => item && Number(item.count ?? 0) > 0)
    .map((item) => Number(item?.value))
    .filter((value) => Number.isFinite(value));
  return values.length
    ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 100) / 100
    : null;
}
