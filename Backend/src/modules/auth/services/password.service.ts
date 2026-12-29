import bcrypt from 'bcryptjs';
import { env } from '../../../config/env';

export interface PasswordService {
  hash(plainPassword: string): Promise<string>;
  verify(plainPassword: string, passwordHash: string): Promise<boolean>;
}

/**
 * Password hashing service using bcrypt with configurable cost factor.
 * Note: bcryptjs is used for broad cross-platform Node compatibility without
 * requiring native C++ build toolchains. To migrate to Argon2id, swap this
 * implementation while keeping the PasswordService interface unchanged.
 */
export function createPasswordService(rounds = env.BCRYPT_ROUNDS): PasswordService {
  return {
    async hash(plainPassword: string): Promise<string> {
      const salt = await bcrypt.genSalt(rounds);
      return bcrypt.hash(plainPassword, salt);
    },

    async verify(plainPassword: string, passwordHash: string): Promise<boolean> {
      if (!plainPassword || !passwordHash) {
        return false;
      }
      return bcrypt.compare(plainPassword, passwordHash);
    },
  };
}

export const defaultPasswordService = createPasswordService();
