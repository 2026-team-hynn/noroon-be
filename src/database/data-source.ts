import 'reflect-metadata';
import * as dotenv from 'dotenv';
import { DataSource } from 'typeorm';
import { RegionMapping } from '../region/entities/region-mapping.entity';
import { RegionSummary } from '../region/entities/region-summary.entity';
import { RegionSnapshot } from '../region/entities/region-snapshot.entity';
import { RegionBoundary } from '../region/entities/region-boundary.entity';
import { SearchKeywordLog } from '../region/entities/search-keyword-log.entity';
import { RegionSearchClickLog } from '../region/entities/region-search-click-log.entity';
import { StationRegionMapping } from '../region/entities/station-region-mapping.entity';
import { Region } from '../region/entities/region.entity';
import { ComparisonLog } from '../comparisons/entities/comparison-log.entity';
import { SigunguBoundary } from '../map/entities/sigungu-boundary.entity';
import { Onboarding } from '../onboarding/entities/onboarding.entity';
import { RecommendationRequestLog } from '../recommendations/entities/recommendation-request-log.entity';
import { RecommendationResultCache } from '../recommendations/entities/recommendation-result-cache.entity';
import { Session } from '../sessions/entities/session.entity';
import { Station } from '../stations/entities/station.entity';

dotenv.config();

const port = Number(process.env.DB_PORT ?? 3306);

export default new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port,
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [
    Region,
    RegionBoundary,
    RegionMapping,
    RegionSummary,
    RegionSnapshot,
    RegionSearchClickLog,
    SearchKeywordLog,
    SigunguBoundary,
    StationRegionMapping,
    Session,
    Onboarding,
    RecommendationRequestLog,
    RecommendationResultCache,
    ComparisonLog,
    Station,
  ],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
});
