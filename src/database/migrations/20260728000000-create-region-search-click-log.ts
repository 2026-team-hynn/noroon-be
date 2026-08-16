import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRegionSearchClickLog20260728000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS region_search_click_log (
        id bigint NOT NULL AUTO_INCREMENT,
        session_id char(36) NULL,
        keyword varchar(100) NULL,
        region_code varchar(10) NOT NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (id),
        INDEX idx_region_search_click_region_created_at (region_code, created_at),
        INDEX idx_region_search_click_session_created_at (session_id, created_at),
        CONSTRAINT fk_region_search_click_log_session
          FOREIGN KEY (session_id) REFERENCES anonymous_session(session_id)
          ON DELETE SET NULL,
        CONSTRAINT fk_region_search_click_log_region
          FOREIGN KEY (region_code) REFERENCES region(region_code)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS region_search_click_log');
  }
}
