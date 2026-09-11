import { Injectable } from '@nestjs/common';
import { HealthResponseDto } from './dto/health-response.dto';

const DEFAULT_VERSION = '0.0.1';

@Injectable()
export class HealthService {
  getHealth(): HealthResponseDto {
    return {
      status: 'UP',
      server_time: new Date().toISOString(),
      version: this.getVersion(),
    };
  }

  private getVersion(): string {
    return process.env.npm_package_version ?? DEFAULT_VERSION;
  }
}
