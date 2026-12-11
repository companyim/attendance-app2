import { Prisma } from '@prisma/client';
import {
  canCancelItem,
  canCancelOrder,
  cancelBlockedReason,
  type CancelActor,
} from './orderCancel';
import {
  cancellableItems,
  deriveOrderStatus,
  itemTalentAmount,
  orderHoldsTalent,
  pendingItems,
} from './orderStatus';
import {
  shopOrderItemRefundReason,
  shopOrderItemRefundReasonPrefix,
  shopOrderRefundReason,
  shopOrderRefundReasonPrefix,
  shopOrderSpendReason,
  shopOrderSpendReasonPrefix,
  shouldRefundItemTalent,
  shouldRefundOrderTalent,
} from './shopTalent';

type Tx = Prisma.TransactionClient;

export type ChargeOrderTalentResult = 'charged' | 'already' | 'insufficient';
export type RefundOrderTalentResult = 'refunded' | 'already' | 'not_charged';

type OrderItemRow = {
  id: string;
  status: string;
  quantity: number;
  priceAtOrder: number;
  productId: string;
  product?: { name?: string | null; stock?: number } | null;
};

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

async function hasWholeOrderRefund(tx: Tx, orderId: string) {
  const earns = await tx.talentTransaction.findMany({
    where: {
      type: 'earn',
      OR: [
        { orderId },
        { reason: { startsWith: shopOrderRefundReasonPrefix(orderId) } },
      ],
    },
    select: { reason: true },
  });
  return earns.some((row) => isWholeOrderRefundReason(row.reason, orderId));
}

function isWholeOrderRefundReason(reason: string, orderId: string): boolean {
  return reason.startsWith(shopOrderRefundReasonPrefix(orderId));
}

async function hasItemRefund(tx: Tx, orderId: string, itemId: string) {
  const prefix = shopOrderItemRefundReasonPrefix(orderId, itemId);
  const byOrderId = await tx.talentTransaction.findFirst({
    where: { orderId, type: 'earn', reason: { startsWith: prefix } },
    select: { id: true },
  });
  if (byOrderId) return true;

  const byReason = await tx.talentTransaction.findFirst({
    where: { type: 'earn', reason: { startsWith: prefix } },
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
  if (await hasWholeOrderRefund(tx, orderId)) {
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

async function refundSingleItemTalent(
  tx: Tx,
  order: { id: string; studentId: string; talentDeducted: boolean; status: string },
  item: OrderItemRow,
): Promise<{ result: RefundOrderTalentResult; amount: number }> {
  if (await hasItemRefund(tx, order.id, item.id)) {
    return { result: 'already', amount: 0 };
  }

  const deducted = order.talentDeducted || (await hasSpendForOrder(tx, order.id));
  if (!shouldRefundItemTalent(item.status, deducted)) {
    return { result: 'not_charged', amount: 0 };
  }

  const amount = itemTalentAmount(item);
  const itemName = item.product?.name || '';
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
        reason: shopOrderItemRefundReason(order.id, item.id, itemName),
      },
    });
  }

  return { result: 'refunded', amount };
}

/**
 * 대기 항목만 달란트를 환불한다. 승인 항목은 그대로 둔다.
 */
export async function refundPendingItemsTalent(
  tx: Tx,
  orderId: string,
): Promise<{ result: RefundOrderTalentResult; amount: number }> {
  await lockOrderRow(tx, orderId);

  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { items: { include: { product: true } } },
  });
  if (!order) return { result: 'not_charged', amount: 0 };

  let amount = 0;
  let refundedAny = false;
  for (const item of pendingItems(order.items)) {
    const refund = await refundSingleItemTalent(tx, order, item);
    amount += refund.amount;
    if (refund.result === 'refunded') refundedAny = true;
  }

  const remaining = order.items.map((item) => (
    item.status === 'pending' ? { ...item, status: 'cancelled' } : item
  ));
  const holdsTalent = orderHoldsTalent(remaining);
  if (order.talentDeducted && !holdsTalent) {
    await tx.order.update({
      where: { id: orderId },
      data: { talentDeducted: false },
    });
  }

  if (refundedAny) return { result: 'refunded', amount };
  if (amount === 0 && !order.talentDeducted) return { result: 'not_charged', amount: 0 };
  return { result: 'already', amount };
}

/**
 * 하위 호환: 주문 전체 환불은 대기 항목만 돌려준다.
 */
export async function refundOrderTalent(
  tx: Tx,
  orderId: string,
  itemNames: string,
): Promise<{ result: RefundOrderTalentResult; amount: number }> {
  await lockOrderRow(tx, orderId);

  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { items: { include: { product: true } } },
  });
  if (!order) return { result: 'not_charged', amount: 0 };

  if (order.items.length > 0) {
    return refundPendingItemsTalent(tx, orderId);
  }

  if (await hasWholeOrderRefund(tx, orderId)) {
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

export type ApplyItemDecision = 'approved' | 'rejected' | 'cancelled';

export async function applyOrderItemDecision(
  tx: Tx,
  params: {
    orderId: string;
    itemId: string;
    nextStatus: ApplyItemDecision;
    adminMemo?: string | null;
    cancelledBy?: CancelActor;
  },
): Promise<{ refunded: number; itemName: string; orderStatus: string }> {
  await lockOrderRow(tx, params.orderId);

  const order = await tx.order.findUnique({
    where: { id: params.orderId },
    include: { items: { include: { product: true } } },
  });
  if (!order) {
    throw Object.assign(new Error('신청을 찾을 수 없습니다.'), { code: 'NOT_FOUND' });
  }

  const item = order.items.find((row) => row.id === params.itemId);
  if (!item) {
    throw Object.assign(new Error('신청 항목을 찾을 수 없습니다.'), { code: 'NOT_FOUND' });
  }
  const actor: CancelActor = params.cancelledBy || 'student';
  if (params.nextStatus === 'cancelled') {
    if (!canCancelItem(item.status, actor)) {
      const message = item.status === 'approved'
        ? '승인된 항목은 취소할 수 없습니다.'
        : '이미 처리된 항목입니다.';
      throw Object.assign(new Error(message), { code: 'ALREADY_PROCESSED' });
    }
  } else if (item.status !== 'pending') {
    throw Object.assign(new Error('이미 처리된 항목입니다.'), { code: 'ALREADY_PROCESSED' });
  }

  if (params.nextStatus === 'approved' && !order.talentDeducted) {
    const charged = await chargeOrderTalent(tx, order.id, orderItemNames(order.items));
    if (charged === 'insufficient') {
      throw Object.assign(new Error('INSUFFICIENT_TALENT'), { code: 'INSUFFICIENT_TALENT' });
    }
    order.talentDeducted = true;
  }

  let refunded = 0;
  if (params.nextStatus === 'rejected' || params.nextStatus === 'cancelled') {
    const refund = await refundSingleItemTalent(tx, order, item);
    refunded = refund.amount;
  }

  await tx.orderItem.update({
    where: { id: item.id },
    data: {
      status: params.nextStatus,
      ...(params.adminMemo !== undefined ? { adminMemo: params.adminMemo || null } : {}),
    },
  });

  if (params.nextStatus === 'approved' && (item.product?.stock ?? 0) > 0) {
    await tx.product.update({
      where: { id: item.productId },
      data: { stock: { decrement: item.quantity } },
    });
  }

  if (params.nextStatus === 'cancelled' && item.status === 'approved') {
    await tx.product.update({
      where: { id: item.productId },
      data: { stock: { increment: item.quantity } },
    });
  }

  const nextItems = order.items.map((row) => (
    row.id === item.id ? { ...row, status: params.nextStatus } : row
  ));
  const orderStatus = deriveOrderStatus(nextItems);
  const holdsTalent = orderHoldsTalent(nextItems);

  await tx.order.update({
    where: { id: order.id },
    data: {
      status: orderStatus,
      talentDeducted: Boolean(order.talentDeducted) && holdsTalent,
      ...(params.nextStatus === 'cancelled' && params.cancelledBy
        ? { cancelledBy: params.cancelledBy, cancelledAt: new Date() }
        : {}),
      ...(params.adminMemo ? { adminMemo: params.adminMemo } : {}),
    },
  });

  return {
    refunded,
    itemName: item.product?.name || '',
    orderStatus,
  };
}

export async function applyPendingItemsDecision(
  tx: Tx,
  params: {
    orderId: string;
    nextStatus: ApplyItemDecision;
    adminMemo?: string | null;
    cancelledBy?: CancelActor;
  },
): Promise<{ refunded: number; count: number; orderStatus: string }> {
  await lockOrderRow(tx, params.orderId);

  const order = await tx.order.findUnique({
    where: { id: params.orderId },
    include: { items: true },
  });
  if (!order) {
    throw Object.assign(new Error('신청을 찾을 수 없습니다.'), { code: 'NOT_FOUND' });
  }

  const actor: CancelActor = params.cancelledBy || 'student';
  const targets = params.nextStatus === 'cancelled'
    ? cancellableItems(order.items, actor)
    : pendingItems(order.items);
  if (targets.length === 0) {
    if (params.nextStatus === 'cancelled') {
      throw Object.assign(new Error(cancelBlockedReason(order.status, order.items, actor)), {
        code: 'ALREADY_PROCESSED',
      });
    }
    throw Object.assign(new Error('이미 처리된 신청입니다.'), { code: 'ALREADY_PROCESSED' });
  }

  if (params.nextStatus === 'cancelled' && !canCancelOrder(order.status, order.items, actor)) {
    throw Object.assign(new Error(cancelBlockedReason(order.status, order.items, actor)), {
      code: 'ALREADY_PROCESSED',
    });
  }

  let refunded = 0;
  let orderStatus = order.status;
  for (const item of targets) {
    const result = await applyOrderItemDecision(tx, {
      orderId: params.orderId,
      itemId: item.id,
      nextStatus: params.nextStatus,
      adminMemo: params.adminMemo,
      cancelledBy: params.cancelledBy,
    });
    refunded += result.refunded;
    orderStatus = result.orderStatus;
  }

  return { refunded, count: targets.length, orderStatus };
}
