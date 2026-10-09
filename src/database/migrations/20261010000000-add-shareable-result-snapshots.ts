import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddShareableResultSnapshots20261010000000 implements MigrationInterface {
  name = 'AddShareableResultSnapshots20261010000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('comparison_log', 'result_payload'))) {
      await queryRunner.query(
        'ALTER TABLE comparison_log ADD COLUMN result_payload json NULL AFTER ai_summary',
      );
    }

    if (!(await queryRunner.hasColumn('comparison_log', 'expires_at'))) {
      await queryRunner.query(
        'ALTER TABLE comparison_log ADD COLUMN expires_at timestamp(6) NULL AFTER result_payload',
      );
      await queryRunner.query(
        'CREATE INDEX idx_comparison_log_expires_at ON comparison_log (expires_at)',
      );
    }

    await queryRunner.query(`
      UPDATE recommendation_result_cache
      SET expires_at = DATE_ADD(created_at, INTERVAL 30 DAY)
      WHERE expires_at IS NULL
    `);
    await queryRunner.query(`
      UPDATE comparison_log
      SET expires_at = DATE_ADD(created_at, INTERVAL 30 DAY)
      WHERE expires_at IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasColumn('comparison_log', 'expires_at')) {
      await queryRunner.query('DROP INDEX idx_comparison_log_expires_at ON comparison_log');
      await queryRunner.query('ALTER TABLE comparison_log DROP COLUMN expires_at');
    }

    if (await queryRunner.hasColumn('comparison_log', 'result_payload')) {
      await queryRunner.query('ALTER TABLE comparison_log DROP COLUMN result_payload');
    }
  }
}
