import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNoroonBaseTables20260702000000 implements MigrationInterface {
  name = 'CreateNoroonBaseTables20260702000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS region (
        region_code varchar(10) NOT NULL,
        region_name varchar(100) NOT NULL,
        sigungu_code varchar(10) NOT NULL,
        sigungu_name varchar(100) NULL,
        sido_code varchar(10) NULL,
        sido_name varchar(100) NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        updated_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (region_code),
        INDEX idx_region_sigungu_code (sigungu_code),
        INDEX idx_region_sido_code (sido_code)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS region_mapping (
        id bigint NOT NULL AUTO_INCREMENT,
        region_code varchar(10) NOT NULL,
        admin_code varchar(10) NOT NULL,
        admin_name varchar(100) NOT NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        updated_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (id),
        UNIQUE KEY uq_region_admin (region_code, admin_code),
        INDEX idx_admin_code (admin_code),
        CONSTRAINT fk_region_mapping_region
          FOREIGN KEY (region_code) REFERENCES region(region_code)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS anonymous_session (
        session_id char(36) NOT NULL,
        housing_type enum('one_room', 'officetel', 'apartment') NULL,
        monthly_rent_min float NULL,
        monthly_rent_max float NULL,
        created_at timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        updated_at timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (session_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS region_summary (
        region_code varchar(10) NOT NULL,
        summary text NULL,
        housing_score float NOT NULL DEFAULT 0,
        noise_score float NOT NULL DEFAULT 0,
        safety_score float NOT NULL DEFAULT 0,
        convenience_score float NOT NULL DEFAULT 0,
        traffic_score float NOT NULL DEFAULT 0,
        population_score float NOT NULL DEFAULT 0,
        base_score float NOT NULL DEFAULT 0,
        feature_version varchar(50) NOT NULL DEFAULT 'v1',
        model_version varchar(50) NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        updated_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (region_code),
        CONSTRAINT fk_region_summary_region
          FOREIGN KEY (region_code) REFERENCES region(region_code)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS recommendation_request_log (
        id bigint NOT NULL AUTO_INCREMENT,
        session_id char(36) NULL,
        region_code varchar(10) NOT NULL,
        weights json NOT NULL,
        result_region_codes json NULL,
        feature_version varchar(50) NULL,
        model_version varchar(50) NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (id),
        INDEX idx_recommendation_request_session_id (session_id),
        INDEX idx_recommendation_request_region_code (region_code),
        INDEX idx_recommendation_request_created_at (created_at),
        CONSTRAINT fk_recommendation_request_session
          FOREIGN KEY (session_id) REFERENCES anonymous_session(session_id)
          ON DELETE SET NULL,
        CONSTRAINT fk_recommendation_request_region
          FOREIGN KEY (region_code) REFERENCES region(region_code)
          ON DELETE RESTRICT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS recommendation_result_cache (
        id bigint NOT NULL AUTO_INCREMENT,
        cache_key varchar(255) NOT NULL,
        region_code varchar(10) NOT NULL,
        weights json NOT NULL,
        result_payload json NOT NULL,
        feature_version varchar(50) NULL,
        model_version varchar(50) NULL,
        expires_at timestamp(6) NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        updated_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (id),
        UNIQUE KEY idx_recommendation_cache_key (cache_key),
        INDEX idx_recommendation_cache_region_code (region_code),
        INDEX idx_recommendation_cache_expires_at (expires_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS comparison_log (
        id bigint NOT NULL AUTO_INCREMENT,
        session_id char(36) NULL,
        region_codes json NOT NULL,
        feature_version varchar(50) NULL,
        model_version varchar(50) NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (id),
        INDEX idx_comparison_log_session_id (session_id),
        INDEX idx_comparison_log_created_at (created_at),
        CONSTRAINT fk_comparison_log_session
          FOREIGN KEY (session_id) REFERENCES anonymous_session(session_id)
          ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS comparison_log');
    await queryRunner.query('DROP TABLE IF EXISTS recommendation_result_cache');
    await queryRunner.query('DROP TABLE IF EXISTS recommendation_request_log');
    await queryRunner.query('DROP TABLE IF EXISTS region_summary');
    await queryRunner.query('DROP TABLE IF EXISTS anonymous_session');
    await queryRunner.query('DROP TABLE IF EXISTS region_mapping');
    await queryRunner.query('DROP TABLE IF EXISTS region');
  }
}
