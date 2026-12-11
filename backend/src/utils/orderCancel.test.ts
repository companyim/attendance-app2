import assert from 'node:assert/strict';
import {
  canCancelItem,
  canCancelOrder,
  cancelBlockedReason,
  cancelRefundsTalent,
  cancelActorLabel,
  orderStatusAfterCancel,
  talentRefundAmount,
} from './orderCancel';

assert.equal(canCancelOrder('pending'), true);
assert.equal(canCancelOrder('approved'), false);
assert.equal(canCancelOrder('rejected'), false);
assert.equal(canCancelOrder('cancelled'), false);
assert.equal(canCancelOrder('partial'), false);
assert.equal(canCancelOrder('approved', undefined, 'admin'), true);
assert.equal(canCancelOrder('partial', undefined, 'admin'), true);
assert.equal(canCancelOrder('rejected', undefined, 'admin'), false);

assert.equal(canCancelOrder('pending', [{ status: 'pending' }]), true);
assert.equal(
  canCancelOrder('pending', [{ status: 'pending' }, { status: 'approved' }]),
  true,
);
assert.equal(canCancelOrder('approved', [{ status: 'approved' }]), false);
assert.equal(canCancelOrder('approved', [{ status: 'approved' }], 'admin'), true);
assert.equal(
  canCancelOrder('partial', [{ status: 'approved' }, { status: 'rejected' }]),
  false,
);
assert.equal(
  canCancelOrder('partial', [{ status: 'approved' }, { status: 'rejected' }], 'admin'),
  true,
);

assert.equal(canCancelItem('pending', 'student'), true);
assert.equal(canCancelItem('approved', 'student'), false);
assert.equal(canCancelItem('approved', 'admin'), true);
assert.equal(canCancelItem('rejected', 'admin'), false);

assert.equal(cancelRefundsTalent(false), false);
assert.equal(cancelRefundsTalent(true), true);

assert.equal(talentRefundAmount(false, 12), 0);
assert.equal(talentRefundAmount(true, 12), 12);
assert.equal(talentRefundAmount(true, -3), 0);

assert.equal(cancelBlockedReason('cancelled'), '이미 취소된 신청입니다.');
assert.equal(cancelBlockedReason('rejected'), '거절된 신청은 취소할 수 없습니다.');
assert.equal(cancelBlockedReason('approved'), '승인된 항목은 취소할 수 없습니다.');
assert.equal(cancelBlockedReason('partial'), '승인된 항목은 취소할 수 없습니다.');
assert.equal(
  cancelBlockedReason('approved', [{ status: 'approved' }]),
  '승인된 항목은 취소할 수 없습니다.',
);
assert.equal(
  cancelBlockedReason('approved', [{ status: 'approved' }], 'admin'),
  '취소할 수 없는 신청입니다.',
);
assert.equal(
  cancelBlockedReason('rejected', [{ status: 'rejected' }]),
  '거절된 신청은 취소할 수 없습니다.',
);

assert.equal(
  orderStatusAfterCancel([{ status: 'pending' }, { status: 'pending' }]),
  'cancelled',
);
assert.equal(
  orderStatusAfterCancel([{ status: 'pending' }, { status: 'approved' }]),
  'partial',
);
assert.equal(
  orderStatusAfterCancel([{ status: 'pending' }, { status: 'approved' }], 'admin'),
  'cancelled',
);
assert.equal(
  orderStatusAfterCancel([{ status: 'pending' }, { status: 'rejected' }]),
  'rejected',
);

assert.equal(cancelActorLabel('student'), '학생');
assert.equal(cancelActorLabel('admin'), '관리자');
assert.equal(cancelActorLabel(null), '');

console.log('orderCancel tests passed');
