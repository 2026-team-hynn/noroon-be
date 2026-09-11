import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddComparisonAiSummary20260901020000 implements MigrationInterface {
  name = 'AddComparisonAiSummary20260901020000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasAiSummary = await queryRunner.hasColumn('comparison_log', 'ai_summary');

    if (!hasAiSummary) {
      await queryRunner.query(`
        ALTER TABLE comparison_log
        ADD COLUMN ai_summary text NULL AFTER model_version
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const hasAiSummary = await queryRunner.hasColumn('comparison_log', 'ai_summary');

    if (hasAiSummary) {
      await queryRunner.query('ALTER TABLE comparison_log DROP COLUMN ai_summary');
    }
  }
}
