import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropRegionSummaryHousingScore20260727010000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasHousingScore = await queryRunner.hasColumn('region_summary', 'housing_score');

    if (hasHousingScore) {
      await queryRunner.query('ALTER TABLE region_summary DROP COLUMN housing_score');
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const hasHousingScore = await queryRunner.hasColumn('region_summary', 'housing_score');

    if (!hasHousingScore) {
      await queryRunner.query(`
        ALTER TABLE region_summary
        ADD COLUMN housing_score float NOT NULL DEFAULT 0 AFTER summary
      `);
    }
  }
}
