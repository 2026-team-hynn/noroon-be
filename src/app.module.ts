import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SessionsModule } from './sessions/sessions.module';
import { RegionModule } from './region/region.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { StationsModule } from './stations/stations.module';
import { MapModule } from './map/map.module';
import { RecommendationsModule } from './recommendations/recommendations.module';
import { ComparisonsModule } from './comparisons/comparisons.module';
import { RankingsModule } from './rankings/rankings.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mysql',
        host: config.get('DB_HOST'),
        port: config.get<number>('DB_PORT'),
        username: config.get('DB_USERNAME'),
        password: config.get('DB_PASSWORD'),
        database: config.get('DB_DATABASE'),
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        synchronize: false,
        logging: config.get('NODE_ENV') === 'development',
      }),
    }),
    SessionsModule,
    RegionModule,
    OnboardingModule,
    StationsModule,
    MapModule,
    RecommendationsModule,
    ComparisonsModule,
    RankingsModule,
    HealthModule,
  ],
})
export class AppModule {}
