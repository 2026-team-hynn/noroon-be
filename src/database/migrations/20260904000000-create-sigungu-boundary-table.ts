import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSigunguBoundaryTable20260904000000 implements MigrationInterface {
  name = 'CreateSigunguBoundaryTable20260904000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS sigungu_boundary (
        sigungu_code varchar(5) NOT NULL,
        sigungu_name varchar(50) NOT NULL,
        sido_code varchar(2) NOT NULL,
        sido_name varchar(50) NOT NULL,
        center_lat decimal(10,7) NULL,
        center_lng decimal(10,7) NULL,
        geometry json NOT NULL,
        base_date varchar(8) NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        updated_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (sigungu_code),
        INDEX idx_sigungu_boundary_sido_code (sido_code)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS sigungu_boundary');
  }
}
