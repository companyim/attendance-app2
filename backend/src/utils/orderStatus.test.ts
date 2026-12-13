import assert from 'node:assert/strict';
import {
  cancellableItems,
  cancellableTalentAmount,
  deriveOrderStatus,
  displayOrderStatus,
  filterOrdersByDisplayStatus,
  formatOrderItemLine,
  itemTalentAmount,
  orderHoldsTalent,
  pendingTalentAmount,
} from './orderStatus';

assert.equal(deriveOrderStatus([]), 'pending');
assert.equal(deriveOrderStatus([{ status: 'pending' }]), 'pending');
assert.equal(
  deriveOrderStatus([{ status: 'pending' }, { status: 'approved' }]),
  'partial',
);
assert.equal(
  deriveOrderStatus([{ status: 'pending' }, { status: 'approved' }, { status: 'rejected' }]),
  'partial',
);
assert.equal(deriveOrderStatus([{ status: 'approved' }]), 'approved');
assert.equal(deriveOrderStatus([{ status: 'rejected' }]), 'rejected');
assert.equal(deriveOrderStatus([{ status: 'cancelled' }]), 'cancelled');
assert.equal(
  deriveOrderStatus([{ status: 'approved' }, { status: 'rejected' }]),
  'partial',
);
assert.equal(
  deriveOrderStatus([{ status: 'approved' }, { status: 'cancelled' }]),
  'partial',
);
assert.equal(
  deriveOrderStatus([{ status: 'rejected' }, { status: 'cancelled' }]),
  'rejected',
);
assert.equal(
  deriveOrderStatus([{ status: 'approved' }, { status: 'approved' }]),
  'approved',
);
assert.equal(
  deriveOrderStatus([{ status: 'pending' }, { status: 'rejected' }]),
  'pending',
);
assert.equal(
  deriveOrderStatus([{ status: '' }, { status: 'approved' }]),
  'partial',
);

assert.equal(
  displayOrderStatus({ status: 'approved', items: [] }),
  'approved',
);
assert.equal(
  displayOrderStatus({
    status: 'pending',
    items: [{ status: 'approved' }, { status: 'pending' }],
  }),
  'partial',
);

const filtered = filterOrdersByDisplayStatus(
  [
    { status: 'pending', items: [{ status: 'pending' }] },
    { status: 'pending', items: [{ status: 'approved' }, { status: 'pending' }] },
    { status: 'approved', items: [] },
  ],
  'partial',
);
assert.equal(filtered.length, 1);
assert.equal(filtered[0].status, 'partial');
assert.equal(
  filterOrdersByDisplayStatus(
    [{ status: 'approved', items: [] }],
    'approved',
  ).length,
  1,
);

assert.equal(itemTalentAmount({ priceAtOrder: 10, quantity: 2 }), 20);
assert.equal(itemTalentAmount({ priceAtOrder: -3, quantity: 2 }), 0);

assert.equal(
  pendingTalentAmount([
    { status: 'pending', priceAtOrder: 10, quantity: 2 },
    { status: 'approved', priceAtOrder: 7, quantity: 1 },
    { status: 'rejected', priceAtOrder: 4, quantity: 1 },
  ]),
  20,
);

assert.equal(
  cancellableItems([{ status: 'pending' }, { status: 'approved' }], 'student').length,
  1,
);
assert.equal(
  cancellableItems([{ status: 'pending' }, { status: 'approved' }], 'admin').length,
  2,
);
assert.equal(
  cancellableTalentAmount(
    [
      { status: 'pending', priceAtOrder: 10, quantity: 1 },
      { status: 'approved', priceAtOrder: 7, quantity: 1 },
    ],
    'admin',
  ),
  17,
);

assert.equal(orderHoldsTalent([{ status: 'approved' }, { status: 'rejected' }]), true);
assert.equal(orderHoldsTalent([{ status: 'pending' }]), true);
assert.equal(orderHoldsTalent([{ status: 'rejected' }, { status: 'cancelled' }]), false);

assert.equal(
  formatOrderItemLine({ product: { name: '노트' }, quantity: 1, status: 'pending' }),
  '노트 x1 (대기중)',
);
assert.equal(
  formatOrderItemLine({ product: { name: '펜' }, quantity: 2, status: 'approved' }),
  '펜 x2 (승인)',
);

console.log('orderStatus tests passed');
