import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropRegionSummaryPopulationScore20260727000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasPopulationScore = await queryRunner.hasColumn('region_summary', 'population_score');

    if (hasPopulationScore) {
      await queryRunner.query('ALTER TABLE region_summary DROP COLUMN population_score');
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const hasPopulationScore = await queryRunner.hasColumn('region_summary', 'population_score');

    if (!hasPopulationScore) {
      await queryRunner.query(`
        ALTER TABLE region_summary
        ADD COLUMN population_score float NOT NULL DEFAULT 0 AFTER traffic_score
      `);
    }
  }
}
