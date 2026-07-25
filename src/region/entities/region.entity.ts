import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { RegionMapping } from './region-mapping.entity';

@Entity('region')
export class Region {
  @PrimaryColumn({ name: 'region_code', type: 'varchar', length: 10 })
  regionCode: string;

  @Column({ name: 'region_name', type: 'varchar', length: 100 })
  regionName: string;

  @Column({ name: 'sigungu_code', type: 'varchar', length: 10 })
  sigunguCode: string;

  @Column({ name: 'sigungu_name', type: 'varchar', length: 100, nullable: true })
  sigunguName: string | null;

  @Column({ name: 'sido_code', type: 'varchar', length: 10, nullable: true })
  sidoCode: string | null;

  @Column({ name: 'sido_name', type: 'varchar', length: 100, nullable: true })
  sidoName: string | null;

  @Column({ name: 'center_lat', type: 'decimal', precision: 10, scale: 7, nullable: true })
  centerLat: string | null;

  @Column({ name: 'center_lng', type: 'decimal', precision: 10, scale: 7, nullable: true })
  centerLng: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(() => RegionMapping, (mapping) => mapping.region)
  mappings: RegionMapping[];
}
