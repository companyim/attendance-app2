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

export function itemStatusValue(item: StatusedItem): string {
  return item.status || 'pending';
}

export function itemTalentAmount(item: { priceAtOrder: number; quantity: number }): number {
  return Math.max(0, item.priceAtOrder * item.quantity);
}

export function pendingItems<T extends StatusedItem>(items: T[]): T[] {
  return items.filter((item) => itemStatusValue(item) === 'pending');
}

export function cancellableItems<T extends StatusedItem>(
  items: T[],
  actor: 'student' | 'admin' = 'student',
): T[] {
  if (actor === 'admin') {
    return items.filter((item) => {
      const status = itemStatusValue(item);
      return status === 'pending' || status === 'approved';
    });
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
  return items.some((item) => {
    const status = itemStatusValue(item);
    return status === 'pending' || status === 'approved';
  });
}

/**
 * 항목 상태로 주문 상태를 계산한다.
 * 승인과 다른 상태(대기·거절·취소)가 섞이면 부분 승인이다.
 */
export function deriveOrderStatus(items: StatusedItem[]): string {
  if (items.length === 0) return 'pending';

  const statuses = items.map(itemStatusValue);
  const hasPending = statuses.some((status) => status === 'pending');
  const hasApproved = statuses.some((status) => status === 'approved');
  const hasRejected = statuses.some((status) => status === 'rejected');
  const hasCancelled = statuses.some((status) => status === 'cancelled');

  if (hasApproved && (hasPending || hasRejected || hasCancelled)) {
    return 'partial';
  }
  if (hasPending) return 'pending';
  if (statuses.every((status) => status === 'cancelled')) return 'cancelled';
  if (hasApproved) return 'approved';
  if (hasRejected) return 'rejected';
  return 'pending';
}

/**
 * 목록·필터용 표시 상태. 항목이 없으면 저장된 주문 상태를 유지한다
 * (상품이 지워져 items가 빈 옛 승인 건).
 */
export function displayOrderStatus(order: {
  status?: string | null;
  items?: StatusedItem[] | null;
}): string {
  const items = order.items || [];
  if (items.length === 0) return order.status || 'pending';
  return deriveOrderStatus(items);
}

export function withDisplayOrderStatus<T extends { status: string; items?: StatusedItem[] | null }>(
  order: T,
): T {
  return { ...order, status: displayOrderStatus(order) };
}

export function filterOrdersByDisplayStatus<
  T extends { status: string; items?: StatusedItem[] | null },
>(orders: T[], status?: string | null): T[] {
  const mapped = orders.map(withDisplayOrderStatus);
  if (!status) return mapped;
  return mapped.filter((order) => order.status === status);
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
