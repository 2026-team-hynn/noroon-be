import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Session } from '../../sessions/entities/session.entity';

@Entity('onboarding')
export class Onboarding {
  @PrimaryColumn({
    name: 'session_id',
    type: 'char',
    length: 36,
  })
  sessionId: string;

  @Column({ name: 'contract_type', type: 'varchar', length: 10 })
  contractType: 'jeonse' | 'monthly';

  @Column({ name: 'housing_budget', type: 'decimal', precision: 10, scale: 2, nullable: true })
  housingBudget: number | null;

  @Column({
    name: 'target_station_id',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  targetStationId: string | null;

  @Column({
    name: 'target_station_name',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  targetStationName: string | null;

  @Column({
    name: 'max_commute_minutes',
    type: 'int',
    nullable: true,
  })
  maxCommuteMinutes: number | null;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt: Date;

  @OneToOne(() => Session, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session: Session;
}
