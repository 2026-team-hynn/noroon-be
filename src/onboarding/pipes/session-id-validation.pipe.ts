import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { isUUID } from 'class-validator';

@Injectable()
export class SessionIdValidationPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isUUID(value)) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_SESSION_ID',
          message: '유효하지 않은 세션 ID입니다.',
        },
      });
    }

    return value;
  }
}
