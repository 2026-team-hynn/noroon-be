import { Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

@Entity('station')
export class Station {
  @PrimaryColumn({
    name: 'station_id',
    type: 'varchar',
    length: 100,
  })
  stationId: string;

  @Column({
    name: 'station_name',
    type: 'varchar',
    length: 100,
  })
  stationName: string;

  @Column({
    name: 'lines',
    type: 'json',
  })
  lines: string[];

  @Column({
    name: 'lat',
    type: 'decimal',
    precision: 10,
    scale: 7,
    nullable: true,
  })
  lat: string | null;

  @Column({
    name: 'lng',
    type: 'decimal',
    precision: 10,
    scale: 7,
    nullable: true,
  })
  lng: string | null;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt: Date;
}
