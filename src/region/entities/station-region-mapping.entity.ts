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
import { Station } from '../../stations/entities/station.entity';
import { Region } from './region.entity';

@Entity('station_region_mapping')
@Unique('uq_station_region', ['stationId', 'regionCode'])
export class StationRegionMapping {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Index('idx_station_region_station_id')
  @Column({ name: 'station_id', type: 'varchar', length: 100 })
  stationId: string;

  @Index('idx_station_region_region_code')
  @Column({ name: 'region_code', type: 'varchar', length: 10 })
  regionCode: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Station, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'station_id' })
  station: Station;

  @ManyToOne(() => Region, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'region_code' })
  region: Region;
}
