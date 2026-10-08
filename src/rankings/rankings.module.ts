import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { RegionSummary } from '../region/entities/region-summary.entity';
import { StationRegionMapping } from '../region/entities/station-region-mapping.entity';
import { Session } from '../sessions/entities/session.entity';
import { Station } from '../stations/entities/station.entity';
import { RankingsController } from './rankings.controller';
import { RankingsService } from './rankings.service';
import { RegionSnapshot } from '../region/entities/region-snapshot.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RegionSummary,
      RegionSnapshot,
      Session,
      Onboarding,
      Station,
      StationRegionMapping,
    ]),
  ],
  controllers: [RankingsController],
  providers: [RankingsService],
})
export class RankingsModule {}
