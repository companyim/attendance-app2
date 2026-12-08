export const TALENT_CATEGORIES = [
  '0~20달란트',
  '21~40달란트',
  '41~60달란트',
  '61~80달란트',
  '81~100달란트',
  '101개 이상',
] as const;

export type TalentCategory = (typeof TALENT_CATEGORIES)[number];

export const DEFAULT_TALENT_CATEGORY: TalentCategory = '0~20달란트';

const TALENT_CATEGORY_SET = new Set<string>(TALENT_CATEGORIES);

export function isTalentCategory(value: string): value is TalentCategory {
  return TALENT_CATEGORY_SET.has(value);
}

export function categoryFromTalentPrice(price: number): TalentCategory {
  const n = Number(price);
  if (!Number.isFinite(n) || n <= 20) return '0~20달란트';
  if (n <= 40) return '21~40달란트';
  if (n <= 60) return '41~60달란트';
  if (n <= 80) return '61~80달란트';
  if (n <= 100) return '81~100달란트';
  return '101개 이상';
}

export function categorySortIndex(category: string): number {
  const index = TALENT_CATEGORIES.indexOf(category as TalentCategory);
  return index === -1 ? TALENT_CATEGORIES.length : index;
}

export function compareCategories(a: string, b: string): number {
  const diff = categorySortIndex(a) - categorySortIndex(b);
  if (diff !== 0) return diff;
  return a.localeCompare(b, 'ko');
}

export function shopFilterCategories(existing: string[]): string[] {
  const leftover = [...new Set(existing)]
    .filter((category) => !isTalentCategory(category))
    .sort((a, b) => a.localeCompare(b, 'ko'));
  return [...TALENT_CATEGORIES, ...leftover];
}
