import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Session } from '../sessions/entities/session.entity';
import { Onboarding } from './entities/onboarding.entity';
import { OnboardingController } from './onboarding.controller';
import { OnboardingService } from './onboarding.service';

@Module({
  imports: [TypeOrmModule.forFeature([Onboarding, Session])],
  controllers: [OnboardingController],
  providers: [OnboardingService],
})
export class OnboardingModule {}
