import { BadRequestException } from '@nestjs/common';
import { SessionIdValidationPipe } from './session-id-validation.pipe';

describe('SessionIdValidationPipe', () => {
  const pipe = new SessionIdValidationPipe();

  it('returns a valid uuid', () => {
    expect(pipe.transform('550e8400-e29b-41d4-a716-446655440000')).toBe(
      '550e8400-e29b-41d4-a716-446655440000',
    );
  });

  it('throws INVALID_SESSION_ID when value is not uuid', () => {
    expect(() => pipe.transform('invalid-session-id')).toThrow(BadRequestException);
  });
});
