export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: '대기중',
  approved: '승인',
  rejected: '거절',
  cancelled: '취소',
  partial: '부분 승인',
};

export type StatusedItem = {
  status?: string | null;
};

export function itemStatusValue(item: StatusedItem): string {
  return item.status || 'pending';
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

/** 항목이 없으면 저장된 주문 상태를 유지한다. */
export function displayOrderStatus(order: {
  status?: string | null;
  items?: StatusedItem[] | null;
}): string {
  const items = order.items || [];
  if (items.length === 0) return order.status || 'pending';
  return deriveOrderStatus(items);
}

export function filterOrdersByDisplayStatus<
  T extends { status: string; items?: StatusedItem[] | null },
>(orders: T[], status?: string | null): T[] {
  const mapped = orders.map((order) => ({
    ...order,
    status: displayOrderStatus(order),
  }));
  if (!status) return mapped;
  return mapped.filter((order) => order.status === status);
}
