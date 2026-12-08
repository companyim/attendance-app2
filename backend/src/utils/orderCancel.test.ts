import assert from 'node:assert/strict';
import {
  canCancelOrder,
  cancelBlockedReason,
  cancelRefundsTalent,
  cancelActorLabel,
  talentRefundAmount,
} from './orderCancel';

assert.equal(canCancelOrder('pending'), true);
assert.equal(canCancelOrder('approved'), false);
assert.equal(canCancelOrder('rejected'), false);
assert.equal(canCancelOrder('cancelled'), false);

assert.equal(cancelRefundsTalent(false), false);
assert.equal(cancelRefundsTalent(true), true);

assert.equal(talentRefundAmount(false, 12), 0);
assert.equal(talentRefundAmount(true, 12), 12);
assert.equal(talentRefundAmount(true, -3), 0);

assert.equal(cancelBlockedReason('cancelled'), '이미 취소된 신청입니다.');
assert.equal(cancelBlockedReason('rejected'), '거절된 신청은 취소할 수 없습니다.');
assert.equal(cancelBlockedReason('approved'), '승인된 신청은 취소할 수 없습니다.');

assert.equal(cancelActorLabel('student'), '학생');
assert.equal(cancelActorLabel('admin'), '관리자');
assert.equal(cancelActorLabel(null), '');

console.log('orderCancel tests passed');
