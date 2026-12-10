import bcrypt from "bcryptjs";

/** bcrypt ignores everything past 72 bytes, so longer passwords are refused, not cut short. */
export const MAX_PASSWORD_BYTES = 72;

export function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}
