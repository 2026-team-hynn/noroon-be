import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Region } from './region.entity';

@Entity('region_mapping')
@Unique('uq_region_admin', ['regionCode', 'adminCode'])
export class RegionMapping {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ name: 'region_code', type: 'varchar', length: 10 })
  regionCode: string;

  @Index('idx_admin_code')
  @Column({ name: 'admin_code', type: 'varchar', length: 10 })
  adminCode: string;

  @Column({ name: 'admin_name', type: 'varchar', length: 100 })
  adminName: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Region, (region) => region.mappings, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'region_code' })
  region: Region;
}
