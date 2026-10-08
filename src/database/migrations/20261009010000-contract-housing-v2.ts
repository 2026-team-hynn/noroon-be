import { MigrationInterface, QueryRunner } from 'typeorm';

export class ContractHousingV220261009010000 implements MigrationInterface {
  name = 'ContractHousingV220261009010000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE TABLE onboarding_housing_legacy AS SELECT session_id, deposit_budget, monthly_budget, residence_period_months FROM onboarding',
    );
    await queryRunner.query(
      "ALTER TABLE onboarding ADD COLUMN contract_type varchar(10) NOT NULL DEFAULT 'monthly' AFTER session_id",
    );
    await queryRunner.query(
      'ALTER TABLE onboarding ADD COLUMN housing_budget decimal(10,2) NULL AFTER contract_type',
    );
    await queryRunner.query(
      'UPDATE onboarding SET housing_budget = monthly_budget WHERE monthly_budget IS NOT NULL',
    );
    // Keep incomplete legacy rows; new writes require a valid budget, recommendations reject null.
    await queryRunner.query(
      'ALTER TABLE onboarding DROP COLUMN deposit_budget, DROP COLUMN monthly_budget, DROP COLUMN residence_period_months',
    );
    await queryRunner.query(
      "ALTER TABLE comparison_log ADD COLUMN contract_type varchar(10) NOT NULL DEFAULT 'monthly' AFTER session_id",
    );
    await queryRunner.query(
      'CREATE TABLE comparison_ai_summary_legacy AS SELECT comparison_id, ai_summary FROM comparison_log',
    );
    await queryRunner.query('UPDATE comparison_log SET ai_summary = NULL');
    // Results generated using the old monthly-only payload must never be reused as v2.
    await queryRunner.query(
      'CREATE TABLE recommendation_result_cache_legacy AS SELECT * FROM recommendation_result_cache',
    );
    await queryRunner.query('DELETE FROM recommendation_result_cache');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE onboarding ADD COLUMN deposit_budget float NULL, ADD COLUMN monthly_budget float NULL, ADD COLUMN residence_period_months int NULL',
    );
    await queryRunner.query(
      "UPDATE onboarding SET monthly_budget = housing_budget WHERE contract_type = 'monthly'",
    );
    await queryRunner.query(
      'UPDATE onboarding o JOIN onboarding_housing_legacy l ON o.session_id = l.session_id SET o.deposit_budget = l.deposit_budget, o.monthly_budget = l.monthly_budget, o.residence_period_months = l.residence_period_months',
    );
    await queryRunner.query(
      'ALTER TABLE onboarding DROP COLUMN contract_type, DROP COLUMN housing_budget',
    );
    await queryRunner.query('ALTER TABLE comparison_log DROP COLUMN contract_type');
    await queryRunner.query(
      'UPDATE comparison_log c JOIN comparison_ai_summary_legacy l ON c.comparison_id = l.comparison_id SET c.ai_summary = l.ai_summary',
    );
    await queryRunner.query('DROP TABLE comparison_ai_summary_legacy');
    await queryRunner.query(
      'INSERT IGNORE INTO recommendation_result_cache SELECT * FROM recommendation_result_cache_legacy',
    );
    await queryRunner.query('DROP TABLE recommendation_result_cache_legacy');
    await queryRunner.query('DROP TABLE onboarding_housing_legacy');
  }
}
