import { HealthService } from './health.service';

describe('HealthService', () => {
  let service: HealthService;

  beforeEach(() => {
    service = new HealthService();
  });

  it('returns server health status', () => {
    const response = service.getHealth();

    expect(response.status).toBe('UP');
    expect(typeof response.server_time).toBe('string');
    expect(typeof response.version).toBe('string');
    expect(new Date(response.server_time).toString()).not.toBe('Invalid Date');
  });
});
