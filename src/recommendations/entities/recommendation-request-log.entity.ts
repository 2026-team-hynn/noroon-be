import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Region } from '../../region/entities/region.entity';
import { Session } from '../../sessions/entities/session.entity';

@Entity('recommendation_request_log')
export class RecommendationRequestLog {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ name: 'session_id', type: 'char', length: 36, nullable: true })
  sessionId: string | null;

  @Column({ name: 'region_code', type: 'varchar', length: 10 })
  regionCode: string;

  @Column({ name: 'weights', type: 'json' })
  weights: Record<string, number>;

  @Column({ name: 'result_region_codes', type: 'json', nullable: true })
  resultRegionCodes: string[] | null;

  @Column({ name: 'feature_version', type: 'varchar', length: 50, nullable: true })
  featureVersion: string | null;

  @Column({ name: 'model_version', type: 'varchar', length: 50, nullable: true })
  modelVersion: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Session, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'session_id' })
  session: Session | null;

  @ManyToOne(() => Region, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'region_code' })
  region: Region;
}
