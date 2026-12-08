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

/** talentPrice 구간. 0~20은 20 이하, 101개 이상은 100 초과. 미분류가 나오지 않게 그 외는 0~20. */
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

/** 고정 6구간을 앞에 두고, DB에만 남은 옛 카테고리는 뒤에 붙인다. */
export function shopFilterCategories(existing: string[]): string[] {
  const leftover = [...new Set(existing)]
    .filter((category) => !isTalentCategory(category))
    .sort((a, b) => a.localeCompare(b, 'ko'));
  return [...TALENT_CATEGORIES, ...leftover];
}
