import { LIMITS, ROOM_CODE_ALPHABET } from '@basta/shared';
import { randomInt } from 'node:crypto';

export function generateRoomCode(exists: (code: string) => boolean): string {
  for (;;) {
    let code = '';
    for (let i = 0; i < LIMITS.roomCodeLength; i++) {
      code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
    }
    if (!exists(code)) return code;
  }
}
