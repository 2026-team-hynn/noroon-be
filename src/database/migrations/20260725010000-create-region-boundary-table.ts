import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRegionBoundaryTable20260725010000 implements MigrationInterface {
  name = 'CreateRegionBoundaryTable20260725010000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS region_boundary (
        region_code varchar(10) NOT NULL,
        geometry json NOT NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        updated_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (region_code),
        CONSTRAINT fk_region_boundary_region
          FOREIGN KEY (region_code) REFERENCES region(region_code)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS region_boundary');
  }
}
