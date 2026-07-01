import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('recommendation_result_cache')
@Index('idx_recommendation_cache_key', ['cacheKey'], { unique: true })
export class RecommendationResultCache {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ name: 'cache_key', type: 'varchar', length: 255 })
  cacheKey: string;

  @Column({ name: 'region_code', type: 'varchar', length: 10 })
  regionCode: string;

  @Column({ name: 'weights', type: 'json' })
  weights: Record<string, number>;

  @Column({ name: 'result_payload', type: 'json' })
  resultPayload: Record<string, unknown>;

  @Column({ name: 'feature_version', type: 'varchar', length: 50, nullable: true })
  featureVersion: string | null;

  @Column({ name: 'model_version', type: 'varchar', length: 50, nullable: true })
  modelVersion: string | null;

  @Column({ name: 'expires_at', type: 'timestamp', nullable: true })
  expiresAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
