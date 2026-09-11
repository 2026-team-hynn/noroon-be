import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { Region } from '../region/entities/region.entity';
import { RegionSnapshot } from '../region/entities/region-snapshot.entity';
import { RegionSummary } from '../region/entities/region-summary.entity';
import { Session } from '../sessions/entities/session.entity';
import { Station } from '../stations/entities/station.entity';
import { RecommendationRequestLog } from './entities/recommendation-request-log.entity';
import { RecommendationResultCache } from './entities/recommendation-result-cache.entity';
import { RecommendationsController } from './recommendations.controller';
import { RecommendationsService } from './recommendations.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RecommendationRequestLog,
      RecommendationResultCache,
      Session,
      Onboarding,
      Region,
      RegionSnapshot,
      RegionSummary,
      Station,
    ]),
  ],
  controllers: [RecommendationsController],
  providers: [RecommendationsService],
})
export class RecommendationsModule {}
