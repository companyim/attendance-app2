import prisma from '../config/database';
import {
  TALENT_CATEGORIES,
  isTalentCategory,
} from '../utils/shopCategories';

export type TalentRecategorizeSummary = {
  scanned: number;
  updated: number;
  byCategory: Record<string, number>;
  leftover: string[];
};

const RANGE_UPDATES: { category: string; gte?: number; lte?: number }[] = [
  { category: '0~20달란트', lte: 20 },
  { category: '21~40달란트', gte: 21, lte: 40 },
  { category: '41~60달란트', gte: 41, lte: 60 },
  { category: '61~80달란트', gte: 61, lte: 80 },
  { category: '81~100달란트', gte: 81, lte: 100 },
  { category: '101개 이상', gte: 101 },
];

/**
 * talentPrice만 보고 category를 맞춘다. 가격·재고·이미지는 건드리지 않는다.
 */
export async function recategorizeProductsByTalentPrice(): Promise<TalentRecategorizeSummary> {
  const summary: TalentRecategorizeSummary = {
    scanned: 0,
    updated: 0,
    byCategory: Object.fromEntries(TALENT_CATEGORIES.map((c) => [c, 0])),
    leftover: [],
  };

  summary.scanned = await prisma.product.count();

  for (const range of RANGE_UPDATES) {
    const talentPrice: { gte?: number; lte?: number } = {};
    if (range.gte !== undefined) talentPrice.gte = range.gte;
    if (range.lte !== undefined) talentPrice.lte = range.lte;

    const result = await prisma.product.updateMany({
      where: {
        talentPrice,
        NOT: { category: range.category },
      },
      data: { category: range.category },
    });
    summary.updated += result.count;
  }

  const grouped = await prisma.product.groupBy({
    by: ['category'],
    _count: { _all: true },
  });

  for (const row of grouped) {
    summary.byCategory[row.category] = row._count._all;
    if (!isTalentCategory(row.category)) {
      summary.leftover.push(row.category);
    }
  }

  if (summary.updated > 0) {
    console.log(`[ShopCategories] recategorized ${summary.updated} / ${summary.scanned} products`);
  } else {
    console.log(`[ShopCategories] categories already match talentPrice (${summary.scanned} products)`);
  }
  if (summary.leftover.length > 0) {
    console.warn(`[ShopCategories] leftover categories: ${summary.leftover.join(', ')}`);
  }

  return summary;
}
