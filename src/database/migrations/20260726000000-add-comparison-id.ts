import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddComparisonId20260726000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE comparison_log
      ADD COLUMN comparison_id char(36) NULL AFTER id
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX idx_comparison_log_comparison_id
      ON comparison_log (comparison_id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX idx_comparison_log_comparison_id ON comparison_log');
    await queryRunner.query('ALTER TABLE comparison_log DROP COLUMN comparison_id');
  }
}
