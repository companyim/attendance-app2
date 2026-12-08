const MAX_TITLE = 80;
const MAX_BODY = 2000;

export function normalizeNoticeTitle(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const title = value.trim().slice(0, MAX_TITLE);
  return title.length > 0 ? title : null;
}

export function normalizeNoticeBody(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const body = value.trim().slice(0, MAX_BODY);
  return body.length > 0 ? body : null;
}

export function parsePublishedFlag(value: unknown, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1 || value === '1') return true;
  if (value === 'false' || value === 0 || value === '0') return false;
  return fallback;
}
