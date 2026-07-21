import { InternalServerErrorException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Session } from './entities/session.entity';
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
      createdAt,
    } as Session;

    sessionsRepository.create.mockReturnValue(session);
    sessionsRepository.save.mockResolvedValue(session);

    await expect(service.createSession()).resolves.toEqual({
      session_id: '550e8400-e29b-41d4-a716-446655440000',
      created_at: '2026-05-01T12:00:00.000Z',
    });
  });

  it('throws SESSION_CREATE_FAILED when session save fails', async () => {
    sessionsRepository.create.mockReturnValue({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
    } as Session);
    sessionsRepository.save.mockRejectedValue(new Error('save failed'));

    await expect(service.createSession()).rejects.toThrow(InternalServerErrorException);
  });
});
