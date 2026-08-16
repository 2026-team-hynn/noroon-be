import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Session } from '../../sessions/entities/session.entity';
import { Region } from './region.entity';

@Entity('region_search_click_log')
@Index('idx_region_search_click_region_created_at', ['regionCode', 'createdAt'])
@Index('idx_region_search_click_session_created_at', ['sessionId', 'createdAt'])
export class RegionSearchClickLog {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ name: 'session_id', type: 'char', length: 36, nullable: true })
  sessionId: string | null;

  @Column({ name: 'keyword', type: 'varchar', length: 100, nullable: true })
  keyword: string | null;

  @Column({ name: 'region_code', type: 'varchar', length: 10 })
  regionCode: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Session, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'session_id' })
  session: Session | null;

  @ManyToOne(() => Region, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'region_code' })
  region: Region;
}
