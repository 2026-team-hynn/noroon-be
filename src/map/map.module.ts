import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RegionBoundary } from '../region/entities/region-boundary.entity';
import { RegionMapping } from '../region/entities/region-mapping.entity';
import { SigunguBoundary } from './entities/sigungu-boundary.entity';
import { MapController } from './map.controller';
import { MapService } from './map.service';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { RegionSnapshot } from '../region/entities/region-snapshot.entity';
import { Session } from '../sessions/entities/session.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RegionMapping,
      RegionBoundary,
      SigunguBoundary,
      RegionSnapshot,
      Onboarding,
      Session,
    ]),
  ],
  controllers: [MapController],
  providers: [MapService],
})
export class MapModule {}
