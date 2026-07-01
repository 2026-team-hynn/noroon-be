import { Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

export enum HousingType {
  ONE_ROOM = 'one_room',
  OFFICETEL = 'officetel',
  APARTMENT = 'apartment',
}

@Entity('anonymous_session')
export class Session {
  @PrimaryColumn({
    name: 'session_id',
    type: 'char',
    length: 36,
  })
  sessionId: string;

  @Column({
    name: 'housing_type',
    type: 'enum',
    enum: HousingType,
    nullable: true,
  })
  housingType: HousingType | null;

  @Column({
    name: 'monthly_rent_min',
    type: 'float',
    nullable: true,
  })
  monthlyRentMin: number | null;

  @Column({
    name: 'monthly_rent_max',
    type: 'float',
    nullable: true,
  })
  monthlyRentMax: number | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamp',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamp',
  })
  updatedAt: Date;
}
