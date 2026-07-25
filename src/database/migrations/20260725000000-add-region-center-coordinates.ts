import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRegionCenterCoordinates20260725000000 implements MigrationInterface {
  name = 'AddRegionCenterCoordinates20260725000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE region
        ADD COLUMN center_lat decimal(10, 7) NULL AFTER sido_name,
        ADD COLUMN center_lng decimal(10, 7) NULL AFTER center_lat
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE region
        DROP COLUMN center_lng,
        DROP COLUMN center_lat
    `);
  }
}
