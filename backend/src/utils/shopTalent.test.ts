import assert from 'node:assert/strict';
import {
  isShopOrderItemRefundReason,
  isShopOrderRefundReason,
  isShopOrderSpendReason,
  pendingOrderChargeAction,
  shopOrderItemRefundReason,
  shopOrderRefundReason,
  shopOrderSpendReason,
  shouldRefundItemTalent,
  shouldRefundOrderTalent,
  talentRefundAmount,
} from './shopTalent';

const orderId = 'ord-1';

assert.equal(
  shopOrderSpendReason(orderId, '노트, 펜'),
  '상품 신청 차감 (주문 ord-1): 노트, 펜',
);
assert.equal(isShopOrderSpendReason(shopOrderSpendReason(orderId, '노트'), orderId), true);
assert.equal(isShopOrderSpendReason('상품 신청: 노트', orderId), false);
assert.equal(isShopOrderSpendReason(shopOrderSpendReason('ord-2', '노트'), orderId), false);

assert.equal(
  shopOrderRefundReason(orderId, '노트'),
  '상품 신청 환불 (주문 ord-1): 노트',
);
assert.equal(isShopOrderRefundReason(shopOrderRefundReason(orderId, '노트'), orderId), true);
assert.equal(isShopOrderRefundReason('상품 신청 취소 환불: 노트', orderId), false);
assert.equal(
  isShopOrderRefundReason(shopOrderItemRefundReason(orderId, 'item-1', '노트'), orderId),
  false,
);

assert.equal(
  shopOrderItemRefundReason(orderId, 'item-1', '노트'),
  '상품 신청 항목 환불 (주문 ord-1 항목 item-1): 노트',
);
assert.equal(
  isShopOrderItemRefundReason(shopOrderItemRefundReason(orderId, 'item-1', '노트'), orderId, 'item-1'),
  true,
);
assert.equal(
  isShopOrderItemRefundReason(shopOrderItemRefundReason(orderId, 'item-2', '노트'), orderId, 'item-1'),
  false,
);

assert.equal(pendingOrderChargeAction('pending', false), 'charge');
assert.equal(pendingOrderChargeAction('pending', true), 'skip-already');
assert.equal(pendingOrderChargeAction('approved', false), 'mark-approved-only');
assert.equal(pendingOrderChargeAction('partial', false), 'mark-approved-only');
assert.equal(pendingOrderChargeAction('approved', true), 'skip-already');
assert.equal(pendingOrderChargeAction('rejected', false), 'skip-not-pending');
assert.equal(pendingOrderChargeAction('cancelled', false), 'skip-not-pending');

assert.equal(shouldRefundOrderTalent('pending', true), true);
assert.equal(shouldRefundOrderTalent('pending', false), false);
assert.equal(shouldRefundOrderTalent('approved', false), false);
assert.equal(shouldRefundOrderTalent('approved', true), false);
assert.equal(shouldRefundOrderTalent('partial', true), false);
assert.equal(shouldRefundOrderTalent('rejected', false), false);
assert.equal(shouldRefundOrderTalent('rejected', true), true);

assert.equal(shouldRefundItemTalent('pending', true), true);
assert.equal(shouldRefundItemTalent('pending', false), false);
assert.equal(shouldRefundItemTalent('approved', true), true);
assert.equal(shouldRefundItemTalent('approved', false), false);
assert.equal(shouldRefundItemTalent('rejected', true), false);

assert.equal(talentRefundAmount(false, 12), 0);
assert.equal(talentRefundAmount(true, 12), 12);
assert.equal(talentRefundAmount(true, -3), 0);

console.log('shopTalent tests passed');
