import { cancellableItems, deriveOrderStatus } from './orderStatus';

export const ORDER_CANCEL_STATUSES = ['pending'] as const;

export type CancelActor = 'student' | 'admin';

export type CancellableItem = { status: string };

export function canCancelItem(itemStatus: string, actor: CancelActor = 'student'): boolean {
  if (itemStatus === 'pending') return true;
  if (itemStatus === 'approved' && actor === 'admin') return true;
  return false;
}

export function canCancelOrder(
  status: string,
  items?: CancellableItem[],
  actor: CancelActor = 'student',
): boolean {
  if (items && items.length > 0) {
    return cancellableItems(items, actor).length > 0;
  }
  if (actor === 'admin') {
    return status === 'pending' || status === 'approved' || status === 'partial';
  }
  return status === 'pending';
}

export function cancelRefundsTalent(talentDeducted: boolean): boolean {
  return talentDeducted;
}

export function cancelBlockedReason(
  status: string,
  items?: CancellableItem[],
  actor: CancelActor = 'student',
): string {
  if (items && items.length > 0) {
    if (cancellableItems(items, actor).length > 0) return '취소할 수 없는 신청입니다.';
    if (actor === 'student' && items.some((item) => item.status === 'approved')) {
      return '승인된 항목은 취소할 수 없습니다.';
    }
    if (items.every((item) => item.status === 'cancelled')) {
      return '이미 취소된 신청입니다.';
    }
    if (items.every((item) => item.status === 'rejected' || item.status === 'cancelled')) {
      return '거절된 신청은 취소할 수 없습니다.';
    }
    return '취소할 수 없는 신청입니다.';
  }

  if (status === 'cancelled') return '이미 취소된 신청입니다.';
  if (status === 'rejected') return '거절된 신청은 취소할 수 없습니다.';
  if (actor === 'student' && (status === 'approved' || status === 'partial')) {
    return '승인된 항목은 취소할 수 없습니다.';
  }
  return '취소할 수 없는 신청입니다.';
}

export function talentRefundAmount(talentDeducted: boolean, totalTalent: number): number {
  if (!cancelRefundsTalent(talentDeducted)) return 0;
  return Math.max(0, totalTalent);
}

export function cancelActorLabel(actor: string | null | undefined): string {
  if (actor === 'student') return '학생';
  if (actor === 'admin') return '관리자';
  return '';
}

export function orderStatusAfterCancel(
  items: CancellableItem[],
  actor: CancelActor = 'student',
): string {
  return deriveOrderStatus(
    items.map((item) => (
      canCancelItem(item.status, actor) ? { ...item, status: 'cancelled' } : item
    )),
  );
}
