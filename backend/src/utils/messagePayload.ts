const MAX_TITLE = 80;
const MAX_BODY = 2000;
const MAX_RECIPIENTS = 500;

export function normalizeMessageTitle(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const title = value.trim().slice(0, MAX_TITLE);
  return title.length > 0 ? title : null;
}

export function normalizeMessageBody(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const body = value.trim().slice(0, MAX_BODY);
  return body.length > 0 ? body : null;
}

export function uniqueStudentIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
    if (ids.length >= MAX_RECIPIENTS) break;
  }
  return ids;
}
