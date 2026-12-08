import prisma from '../config/database';
import { pendingOrderChargeAction } from '../utils/shopTalent';
import { chargeOrderTalent, orderItemNames } from '../utils/shopOrderTalent';

export type ShopTalentChargeSummary = {
  scanned: number;
  markedApproved: number;
  chargedPending: number;
  skippedAlreadyCharged: number;
  skippedNotPending: number;
  skippedInsufficient: number;
  chargedTalentTotal: number;
};

function emptySummary(): ShopTalentChargeSummary {
  return {
    scanned: 0,
    markedApproved: 0,
    chargedPending: 0,
    skippedAlreadyCharged: 0,
    skippedNotPending: 0,
    skippedInsufficient: 0,
    chargedTalentTotal: 0,
  };
}

/**
 * 기존 대기 주문만 달란트를 차감한다. 이미 승인된 건은 잔액을 건드리지 않는다.
 * 같은 주문 spend 거래/차감 플래그가 있으면 건너뛰어 이중 차감을 막는다.
 */
export async function chargePendingOrderTalent(): Promise<ShopTalentChargeSummary> {
  const summary = emptySummary();
  const url = process.env.DATABASE_URL?.trim() || '';
  if (!url || url.startsWith('file:')) {
    console.log('[ShopTalentCharge] SQLite 환경 - 스킵');
    return summary;
  }

  const marked = await prisma.order.updateMany({
    where: { status: 'approved', talentDeducted: false },
    data: { talentDeducted: true },
  });
  summary.markedApproved = marked.count;
  if (marked.count > 0) {
    console.log(`[ShopTalentCharge] 승인 주문 ${marked.count}건 차감 표시만 맞춤 (잔액 변경 없음)`);
  }

  const pending = await prisma.order.findMany({
    where: { status: 'pending', talentDeducted: false },
    include: { items: { include: { product: true } }, student: { select: { name: true } } },
    orderBy: { createdAt: 'asc' },
  });
  summary.scanned = pending.length;

  for (const order of pending) {
    const action = pendingOrderChargeAction(order.status, order.talentDeducted);
    if (action !== 'charge') {
      if (action === 'skip-already') summary.skippedAlreadyCharged += 1;
      else if (action === 'skip-not-pending') summary.skippedNotPending += 1;
      continue;
    }

    const itemNames = orderItemNames(order.items);
    const result = await prisma.$transaction(async (tx) => (
      chargeOrderTalent(tx, order.id, itemNames)
    ));

    if (result === 'charged') {
      summary.chargedPending += 1;
      summary.chargedTalentTotal += Math.max(0, order.totalTalent);
      console.log(
        `[ShopTalentCharge] 대기 주문 ${order.id} (${order.student.name}) ${order.totalTalent} 차감`,
      );
    } else if (result === 'already') {
      summary.skippedAlreadyCharged += 1;
    } else {
      summary.skippedInsufficient += 1;
      console.warn(
        `[ShopTalentCharge] 대기 주문 ${order.id} (${order.student.name}) 잔액 부족으로 이번엔 건너뜀`,
      );
    }
  }

  console.log(
    `[ShopTalentCharge] scanned=${summary.scanned} charged=${summary.chargedPending} already=${summary.skippedAlreadyCharged} insufficient=${summary.skippedInsufficient} markedApproved=${summary.markedApproved}`,
  );
  return summary;
}
