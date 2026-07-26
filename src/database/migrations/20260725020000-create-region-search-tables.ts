import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRegionSearchTables20260725020000 implements MigrationInterface {
  name = 'CreateRegionSearchTables20260725020000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS station_region_mapping (
        id bigint NOT NULL AUTO_INCREMENT,
        station_id varchar(100) NOT NULL,
        region_code varchar(10) NOT NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        updated_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (id),
        UNIQUE KEY uq_station_region (station_id, region_code),
        INDEX idx_station_region_station_id (station_id),
        INDEX idx_station_region_region_code (region_code),
        CONSTRAINT fk_station_region_mapping_station
          FOREIGN KEY (station_id) REFERENCES station(station_id)
          ON DELETE CASCADE,
        CONSTRAINT fk_station_region_mapping_region
          FOREIGN KEY (region_code) REFERENCES region(region_code)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS search_keyword_log (
        id bigint NOT NULL AUTO_INCREMENT,
        session_id char(36) NOT NULL,
        keyword varchar(100) NOT NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (id),
        INDEX idx_search_keyword_session_created_at (session_id, created_at),
        CONSTRAINT fk_search_keyword_log_session
          FOREIGN KEY (session_id) REFERENCES anonymous_session(session_id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS search_keyword_log');
    await queryRunner.query('DROP TABLE IF EXISTS station_region_mapping');
  }
}
