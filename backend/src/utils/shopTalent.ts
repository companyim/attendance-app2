export type PendingOrderChargeAction =
  | 'charge'
  | 'skip-already'
  | 'skip-not-pending'
  | 'mark-approved-only';

export function shopOrderSpendReasonPrefix(orderId: string): string {
  return `상품 신청 차감 (주문 ${orderId})`;
}

export function shopOrderRefundReasonPrefix(orderId: string): string {
  return `상품 신청 환불 (주문 ${orderId})`;
}

export function shopOrderSpendReason(orderId: string, itemNames: string): string {
  const names = itemNames.trim();
  return names
    ? `${shopOrderSpendReasonPrefix(orderId)}: ${names}`
    : shopOrderSpendReasonPrefix(orderId);
}

export function shopOrderRefundReason(orderId: string, itemNames: string): string {
  const names = itemNames.trim();
  return names
    ? `${shopOrderRefundReasonPrefix(orderId)}: ${names}`
    : shopOrderRefundReasonPrefix(orderId);
}

export function shopOrderItemRefundReasonPrefix(orderId: string, itemId: string): string {
  return `상품 신청 항목 환불 (주문 ${orderId} 항목 ${itemId})`;
}

export function shopOrderItemRefundReason(orderId: string, itemId: string, itemName: string): string {
  const name = itemName.trim();
  return name
    ? `${shopOrderItemRefundReasonPrefix(orderId, itemId)}: ${name}`
    : shopOrderItemRefundReasonPrefix(orderId, itemId);
}

export function isShopOrderSpendReason(reason: string, orderId: string): boolean {
  return reason.startsWith(shopOrderSpendReasonPrefix(orderId));
}

export function isShopOrderRefundReason(reason: string, orderId: string): boolean {
  return reason.startsWith(shopOrderRefundReasonPrefix(orderId));
}

export function isShopOrderItemRefundReason(reason: string, orderId: string, itemId: string): boolean {
  return reason.startsWith(shopOrderItemRefundReasonPrefix(orderId, itemId));
}

/**
 * 부트 복구/원샷 마이그레이션이 주문을 어떻게 다룰지.
 * 승인 건은 잔액을 건드리지 않고 차감 표시만 맞춘다.
 */
export function pendingOrderChargeAction(
  status: string,
  talentDeducted: boolean,
): PendingOrderChargeAction {
  if (talentDeducted) return 'skip-already';
  if (status === 'approved' || status === 'partial') return 'mark-approved-only';
  if (status === 'pending') return 'charge';
  return 'skip-not-pending';
}

export function shouldRefundOrderTalent(status: string, talentDeducted: boolean): boolean {
  if (status === 'approved' || status === 'partial') return false;
  return talentDeducted;
}

export function shouldRefundItemTalent(itemStatus: string, talentDeducted: boolean): boolean {
  if (itemStatus !== 'pending' && itemStatus !== 'approved') return false;
  return talentDeducted;
}

export function talentRefundAmount(talentDeducted: boolean, totalTalent: number): number {
  if (!talentDeducted) return 0;
  return Math.max(0, totalTalent);
}
