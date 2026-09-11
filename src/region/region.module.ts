import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Session } from '../sessions/entities/session.entity';
import { Station } from '../stations/entities/station.entity';
import { Region } from './entities/region.entity';
import { RegionMapping } from './entities/region-mapping.entity';
import { RegionSearchClickLog } from './entities/region-search-click-log.entity';
import { SearchKeywordLog } from './entities/search-keyword-log.entity';
import { StationRegionMapping } from './entities/station-region-mapping.entity';
import { RegionSummary } from './entities/region-summary.entity';
import { RegionSnapshot } from './entities/region-snapshot.entity';
import { RegionService } from './region.service';
import { RegionController } from './region.controller';
import { SearchRegionsController } from './search-regions.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Region,
      RegionMapping,
      RegionSummary,
      RegionSnapshot,
      RegionSearchClickLog,
      SearchKeywordLog,
      StationRegionMapping,
      Session,
      Onboarding,
      Station,
    ]),
  ],
  controllers: [RegionController, SearchRegionsController],
  providers: [RegionService],
  exports: [RegionService],
})
export class RegionModule {}
