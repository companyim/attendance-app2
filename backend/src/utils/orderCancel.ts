export const ORDER_CANCEL_STATUSES = ['pending'] as const;

export type CancelActor = 'student' | 'admin';

export function canCancelOrder(status: string): boolean {
  return status === 'pending';
}

export function cancelRefundsTalent(talentDeducted: boolean): boolean {
  return talentDeducted;
}

export function cancelBlockedReason(status: string): string {
  if (status === 'cancelled') return '이미 취소된 신청입니다.';
  if (status === 'rejected') return '거절된 신청은 취소할 수 없습니다.';
  if (status === 'approved') return '승인된 신청은 취소할 수 없습니다.';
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
