import { Prisma } from '@prisma/client';
import {
  shopOrderRefundReason,
  shopOrderRefundReasonPrefix,
  shopOrderSpendReason,
  shopOrderSpendReasonPrefix,
  shouldRefundOrderTalent,
} from './shopTalent';

type Tx = Prisma.TransactionClient;

export type ChargeOrderTalentResult = 'charged' | 'already' | 'insufficient';
export type RefundOrderTalentResult = 'refunded' | 'already' | 'not_charged';

export function orderItemNames(
  items: Array<{ product?: { name?: string | null } | null }>,
): string {
  return items
    .map((item) => item.product?.name)
    .filter((name): name is string => Boolean(name))
    .join(', ');
}

async function lockOrderRow(tx: Tx, orderId: string) {
  const url = process.env.DATABASE_URL?.trim() || '';
  if (!url || url.startsWith('file:')) return;
  await tx.$executeRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
}

async function hasSpendForOrder(tx: Tx, orderId: string) {
  const byOrderId = await tx.talentTransaction.findFirst({
    where: { orderId, type: 'spend' },
    select: { id: true },
  });
  if (byOrderId) return true;

  const byReason = await tx.talentTransaction.findFirst({
    where: { type: 'spend', reason: { startsWith: shopOrderSpendReasonPrefix(orderId) } },
    select: { id: true },
  });
  return Boolean(byReason);
}

async function hasRefundForOrder(tx: Tx, orderId: string) {
  const byOrderId = await tx.talentTransaction.findFirst({
    where: { orderId, type: 'earn' },
    select: { id: true },
  });
  if (byOrderId) return true;

  const byReason = await tx.talentTransaction.findFirst({
    where: { type: 'earn', reason: { startsWith: shopOrderRefundReasonPrefix(orderId) } },
    select: { id: true },
  });
  return Boolean(byReason);
}

/**
 * 주문 1건의 달란트를 차감한다. 같은 주문은 두 번 깎지 않는다.
 * 호출부는 반드시 prisma.$transaction 안에서 써야 한다.
 */
export async function chargeOrderTalent(
  tx: Tx,
  orderId: string,
  itemNames: string,
): Promise<ChargeOrderTalentResult> {
  await lockOrderRow(tx, orderId);

  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order) return 'already';
  if (await hasRefundForOrder(tx, orderId)) {
    if (order.talentDeducted) {
      await tx.order.update({
        where: { id: orderId },
        data: { talentDeducted: false },
      });
    }
    return 'already';
  }
  if (order.talentDeducted) return 'already';
  if (await hasSpendForOrder(tx, orderId)) {
    await tx.order.update({
      where: { id: orderId },
      data: { talentDeducted: true },
    });
    return 'already';
  }

  if (order.totalTalent > 0) {
    const charged = await tx.student.updateMany({
      where: { id: order.studentId, talent: { gte: order.totalTalent } },
      data: { talent: { decrement: order.totalTalent } },
    });
    if (charged.count === 0) return 'insufficient';

    await tx.talentTransaction.create({
      data: {
        studentId: order.studentId,
        orderId: order.id,
        type: 'spend',
        amount: -order.totalTalent,
        reason: shopOrderSpendReason(order.id, itemNames),
      },
    });
  }

  await tx.order.update({
    where: { id: orderId },
    data: { talentDeducted: true },
  });
  return 'charged';
}

/**
 * 차감된 주문의 달란트를 환불한다. 같은 주문은 두 번 돌려주지 않는다.
 */
export async function refundOrderTalent(
  tx: Tx,
  orderId: string,
  itemNames: string,
): Promise<{ result: RefundOrderTalentResult; amount: number }> {
  await lockOrderRow(tx, orderId);

  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order) return { result: 'not_charged', amount: 0 };

  if (await hasRefundForOrder(tx, orderId)) {
    if (order.talentDeducted) {
      await tx.order.update({
        where: { id: orderId },
        data: { talentDeducted: false },
      });
    }
    return { result: 'already', amount: 0 };
  }

  if (!shouldRefundOrderTalent(order.status, order.talentDeducted)) {
    return { result: 'not_charged', amount: 0 };
  }

  const amount = Math.max(0, order.totalTalent);
  if (amount > 0) {
    await tx.student.update({
      where: { id: order.studentId },
      data: { talent: { increment: amount } },
    });
    await tx.talentTransaction.create({
      data: {
        studentId: order.studentId,
        orderId: order.id,
        type: 'earn',
        amount,
        reason: shopOrderRefundReason(order.id, itemNames),
      },
    });
  }

  await tx.order.update({
    where: { id: orderId },
    data: { talentDeducted: false },
  });
  return { result: 'refunded', amount };
}
