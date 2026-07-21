import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOnboardingTable20260721000000 implements MigrationInterface {
  name = 'CreateOnboardingTable20260721000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS onboarding (
        session_id char(36) NOT NULL,
        deposit_budget float NULL,
        monthly_budget float NULL,
        residence_period_months int NULL,
        target_station_id varchar(100) NULL,
        target_station_name varchar(100) NULL,
        max_commute_minutes int NULL,
        created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        updated_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (session_id),
        CONSTRAINT fk_onboarding_session
          FOREIGN KEY (session_id) REFERENCES anonymous_session(session_id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS onboarding');
  }
}
