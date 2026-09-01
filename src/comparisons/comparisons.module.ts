import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Region } from '../region/entities/region.entity';
import { RegionSnapshot } from '../region/entities/region-snapshot.entity';
import { RegionSummary } from '../region/entities/region-summary.entity';
import { StationRegionMapping } from '../region/entities/station-region-mapping.entity';
import { Session } from '../sessions/entities/session.entity';
import { Station } from '../stations/entities/station.entity';
import { ComparisonsController } from './comparisons.controller';
import { ComparisonsService } from './comparisons.service';
import { ComparisonLog } from './entities/comparison-log.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ComparisonLog,
      Session,
      Onboarding,
      Region,
      RegionSnapshot,
      RegionSummary,
      Station,
      StationRegionMapping,
    ]),
  ],
  controllers: [ComparisonsController],
  providers: [ComparisonsService],
})
export class ComparisonsModule {}
