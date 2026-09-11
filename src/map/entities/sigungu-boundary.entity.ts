import { Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import type { GeoJsonGeometry } from '../../region/entities/region-boundary.entity';

@Entity('sigungu_boundary')
export class SigunguBoundary {
  @PrimaryColumn({ name: 'sigungu_code', type: 'varchar', length: 5 })
  sigunguCode: string;

  @Column({ name: 'sigungu_name', type: 'varchar', length: 50 })
  sigunguName: string;

  @Column({ name: 'sido_code', type: 'varchar', length: 2 })
  sidoCode: string;

  @Column({ name: 'sido_name', type: 'varchar', length: 50 })
  sidoName: string;

  @Column({ name: 'center_lat', type: 'decimal', precision: 10, scale: 7, nullable: true })
  centerLat: string | null;

  @Column({ name: 'center_lng', type: 'decimal', precision: 10, scale: 7, nullable: true })
  centerLng: string | null;

  @Column({ name: 'geometry', type: 'json' })
  geometry: GeoJsonGeometry;

  @Column({ name: 'base_date', type: 'varchar', length: 8, nullable: true })
  baseDate: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
