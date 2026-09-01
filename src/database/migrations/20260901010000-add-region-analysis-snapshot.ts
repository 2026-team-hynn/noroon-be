import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRegionAnalysisSnapshot20260901010000 implements MigrationInterface {
  name = 'AddRegionAnalysisSnapshot20260901010000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasAnalysisSnapshot = await queryRunner.hasColumn('region_snapshot', 'analysis_snapshot');

    if (!hasAnalysisSnapshot) {
      await queryRunner.query(`
        ALTER TABLE region_snapshot
        ADD COLUMN analysis_snapshot json NULL AFTER recommendation_snapshot
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const hasAnalysisSnapshot = await queryRunner.hasColumn('region_snapshot', 'analysis_snapshot');

    if (hasAnalysisSnapshot) {
      await queryRunner.query('ALTER TABLE region_snapshot DROP COLUMN analysis_snapshot');
    }
  }
}
