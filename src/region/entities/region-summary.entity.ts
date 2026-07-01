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

@Entity('region_summary')
export class RegionSummary {
  @PrimaryColumn({ name: 'region_code', type: 'varchar', length: 10 })
  regionCode: string;

  @Column({ name: 'summary', type: 'text', nullable: true })
  summary: string | null;

  @Column({ name: 'housing_score', type: 'float', default: 0 })
  housingScore: number;

  @Column({ name: 'noise_score', type: 'float', default: 0 })
  noiseScore: number;

  @Column({ name: 'safety_score', type: 'float', default: 0 })
  safetyScore: number;

  @Column({ name: 'convenience_score', type: 'float', default: 0 })
  convenienceScore: number;

  @Column({ name: 'traffic_score', type: 'float', default: 0 })
  trafficScore: number;

  @Column({ name: 'population_score', type: 'float', default: 0 })
  populationScore: number;

  @Column({ name: 'base_score', type: 'float', default: 0 })
  baseScore: number;

  @Column({ name: 'feature_version', type: 'varchar', length: 50, default: 'v1' })
  featureVersion: string;

  @Column({ name: 'model_version', type: 'varchar', length: 50, nullable: true })
  modelVersion: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToOne(() => Region, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'region_code' })
  region: Region;
}
