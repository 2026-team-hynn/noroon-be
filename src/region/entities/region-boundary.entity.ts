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

export type GeoJsonPolygonType = 'Polygon' | 'MultiPolygon';

export interface GeoJsonGeometry {
  type: GeoJsonPolygonType;
  coordinates: number[][][] | number[][][][];
}

@Entity('region_boundary')
export class RegionBoundary {
  @PrimaryColumn({ name: 'region_code', type: 'varchar', length: 10 })
  regionCode: string;

  @Column({ name: 'geometry', type: 'json' })
  geometry: GeoJsonGeometry;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToOne(() => Region, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'region_code' })
  region: Region;
}
