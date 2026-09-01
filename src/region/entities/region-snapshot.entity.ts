import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Region } from './region.entity';

export type RegionSnapshotJson = Record<string, unknown>;

@Entity('region_snapshot')
export class RegionSnapshot {
  @PrimaryColumn({ name: 'region_code', type: 'varchar', length: 10 })
  regionCode: string;

  @Column({ name: 'feature_version', type: 'varchar', length: 50, nullable: true })
  featureVersion: string | null;

  @Column({ name: 'model_version', type: 'varchar', length: 50, nullable: true })
  modelVersion: string | null;

  @Column({ name: 'feature_snapshot', type: 'json', nullable: true })
  featureSnapshot: RegionSnapshotJson | null;

  @Column({ name: 'comparison_snapshot', type: 'json', nullable: true })
  comparisonSnapshot: RegionSnapshotJson | null;

  @Column({ name: 'percentile_snapshot', type: 'json', nullable: true })
  percentileSnapshot: RegionSnapshotJson | null;

  @Column({ name: 'housing_snapshot', type: 'json', nullable: true })
  housingSnapshot: RegionSnapshotJson | null;

  @Column({ name: 'population_snapshot', type: 'json', nullable: true })
  populationSnapshot: RegionSnapshotJson | null;

  @Column({ name: 'recommendation_snapshot', type: 'json', nullable: true })
  recommendationSnapshot: RegionSnapshotJson | null;

  @Column({ name: 'analysis_snapshot', type: 'json', nullable: true })
  analysisSnapshot: RegionSnapshotJson | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToOne(() => Region, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'region_code' })
  region: Region;
}
