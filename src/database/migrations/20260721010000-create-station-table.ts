import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateStationTable20260721010000 implements MigrationInterface {
  name = 'CreateStationTable20260721010000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS station (
        station_id varchar(100) NOT NULL,
        station_name varchar(100) NOT NULL,
        \`lines\` json NOT NULL,
        lat decimal(10, 7) NULL,
        lng decimal(10, 7) NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        updated_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (station_id),
        INDEX idx_station_name (station_name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS station');
  }
}
