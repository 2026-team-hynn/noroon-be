import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { HousingType, Session } from './entities/session.entity';
import { SessionsService } from './sessions.service';

describe('SessionsService', () => {
  let service: SessionsService;
  let sessionsRepository: jest.Mocked<Pick<Repository<Session>, 'create' | 'save'>>;

  beforeEach(() => {
    sessionsRepository = {
      create: jest.fn(),
      save: jest.fn(),
    };

    service = new SessionsService(sessionsRepository as unknown as Repository<Session>);
  });

  it('creates an anonymous session', async () => {
    const createdAt = new Date('2026-05-01T12:00:00.000Z');
    const session = {
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      housingType: HousingType.ONE_ROOM,
      monthlyRentMin: 30,
      monthlyRentMax: 60,
      createdAt,
    } as Session;

    sessionsRepository.create.mockReturnValue(session);
    sessionsRepository.save.mockResolvedValue(session);

    await expect(
      service.createSession({
        housing_type: HousingType.ONE_ROOM,
        monthly_rent_range: {
          min: 30,
          max: 60,
        },
      }),
    ).resolves.toEqual({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      housing_type: HousingType.ONE_ROOM,
      monthly_rent_range: {
        min: 30,
        max: 60,
      },
      created_at: '2026-05-01T12:00:00.000Z',
    });
  });

  it('throws INVALID_INPUT when monthly rent min is greater than max', async () => {
    await expect(
      service.createSession({
        monthly_rent_range: {
          min: 70,
          max: 60,
        },
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
