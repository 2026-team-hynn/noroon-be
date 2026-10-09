const DEFAULT_RESULT_SHARE_TTL_DAYS = 30;

export function createResultExpiration(now = new Date()): Date {
  const configuredTtl = Number(process.env.RESULT_SHARE_TTL_DAYS);
  const ttlDays =
    Number.isInteger(configuredTtl) && configuredTtl > 0
      ? configuredTtl
      : DEFAULT_RESULT_SHARE_TTL_DAYS;

  return new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000);
}

export function isResultExpired(expiresAt: Date | null | undefined, now = new Date()): boolean {
  return expiresAt instanceof Date && expiresAt.getTime() <= now.getTime();
}
