import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RegionBoundary } from '../region/entities/region-boundary.entity';
import { RegionMapping } from '../region/entities/region-mapping.entity';
import { SigunguBoundary } from './entities/sigungu-boundary.entity';
import { MapController } from './map.controller';
import { MapService } from './map.service';

@Module({
  imports: [TypeOrmModule.forFeature([RegionMapping, RegionBoundary, SigunguBoundary])],
  controllers: [MapController],
  providers: [MapService],
})
export class MapModule {}
