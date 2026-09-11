import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRegionSnapshotTable20260901000000 implements MigrationInterface {
  name = 'CreateRegionSnapshotTable20260901000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS region_snapshot (
        region_code varchar(10) NOT NULL,
        feature_version varchar(50) NULL,
        model_version varchar(50) NULL,
        feature_snapshot json NULL,
        comparison_snapshot json NULL,
        percentile_snapshot json NULL,
        housing_snapshot json NULL,
        population_snapshot json NULL,
        recommendation_snapshot json NULL,
        analysis_snapshot json NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        updated_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (region_code),
        INDEX idx_region_snapshot_feature_version (feature_version),
        CONSTRAINT fk_region_snapshot_region
          FOREIGN KEY (region_code) REFERENCES region(region_code)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS region_snapshot');
  }
}
