export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: '대기중',
  approved: '승인',
  rejected: '거절',
  cancelled: '취소',
  partial: '부분 승인',
};

export type OrderItemStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export type StatusedItem = {
  status: string;
  priceAtOrder?: number;
  quantity?: number;
};

export function itemTalentAmount(item: { priceAtOrder: number; quantity: number }): number {
  return Math.max(0, item.priceAtOrder * item.quantity);
}

export function pendingItems<T extends StatusedItem>(items: T[]): T[] {
  return items.filter((item) => item.status === 'pending');
}

export function cancellableItems<T extends StatusedItem>(
  items: T[],
  actor: 'student' | 'admin' = 'student',
): T[] {
  if (actor === 'admin') {
    return items.filter((item) => item.status === 'pending' || item.status === 'approved');
  }
  return pendingItems(items);
}

export function pendingTalentAmount(
  items: Array<{ status: string; priceAtOrder: number; quantity: number }>,
): number {
  return pendingItems(items).reduce((sum, item) => sum + itemTalentAmount(item), 0);
}

export function cancellableTalentAmount(
  items: Array<{ status: string; priceAtOrder: number; quantity: number }>,
  actor: 'student' | 'admin' = 'student',
): number {
  return cancellableItems(items, actor).reduce((sum, item) => sum + itemTalentAmount(item), 0);
}

export function orderHoldsTalent(items: StatusedItem[]): boolean {
  return items.some((item) => item.status === 'pending' || item.status === 'approved');
}

/**
 * 항목 상태로 주문 상태를 계산한다.
 * 대기 항목이 있으면 주문은 대기로 남고, 승인+거절이 섞이면 부분 승인이다.
 */
export function deriveOrderStatus(items: StatusedItem[]): string {
  if (items.length === 0) return 'pending';

  const hasPending = items.some((item) => item.status === 'pending');
  if (hasPending) return 'pending';

  const hasApproved = items.some((item) => item.status === 'approved');
  const hasRejected = items.some((item) => item.status === 'rejected');
  const allCancelled = items.every((item) => item.status === 'cancelled');

  if (allCancelled) return 'cancelled';
  if (hasApproved && (hasRejected || items.some((item) => item.status === 'cancelled'))) {
    return 'partial';
  }
  if (hasApproved) return 'approved';
  if (hasRejected) return 'rejected';
  return 'pending';
}

export function formatOrderItemLine(item: {
  product?: { name?: string | null } | null;
  quantity: number;
  status?: string;
}): string {
  const name = item.product?.name || '상품';
  const qty = `x${item.quantity}`;
  const status = item.status ? ORDER_STATUS_LABEL[item.status] || item.status : '';
  return status ? `${name} ${qty} (${status})` : `${name} ${qty}`;
}
