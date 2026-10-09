import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Session } from '../../sessions/entities/session.entity';

@Entity('comparison_log')
export class ComparisonLog {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ name: 'comparison_id', type: 'char', length: 36, unique: true })
  comparisonId: string;

  @Column({ name: 'session_id', type: 'char', length: 36, nullable: true })
  sessionId: string | null;

  @Column({ name: 'contract_type', type: 'varchar', length: 10, default: 'monthly' })
  contractType: 'jeonse' | 'monthly';

  @Column({ name: 'region_codes', type: 'json' })
  regionCodes: string[];

  @Column({ name: 'feature_version', type: 'varchar', length: 50, nullable: true })
  featureVersion: string | null;

  @Column({ name: 'model_version', type: 'varchar', length: 50, nullable: true })
  modelVersion: string | null;

  @Column({ name: 'ai_summary', type: 'text', nullable: true })
  aiSummary: string | null;

  @Column({ name: 'result_payload', type: 'json', nullable: true })
  resultPayload: Record<string, unknown> | null;

  @Column({ name: 'expires_at', type: 'timestamp', nullable: true })
  expiresAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Session, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'session_id' })
  session: Session | null;
}
