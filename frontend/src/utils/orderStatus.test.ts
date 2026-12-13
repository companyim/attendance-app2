import {
  deriveOrderStatus,
  displayOrderStatus,
  filterOrdersByDisplayStatus,
} from './orderStatus';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)} but got ${String(actual)}`);
  }
}

assertEqual(deriveOrderStatus([]), 'pending', 'empty');
assertEqual(deriveOrderStatus([{ status: 'pending' }]), 'pending', 'all pending');
assertEqual(
  deriveOrderStatus([{ status: 'pending' }, { status: 'approved' }]),
  'partial',
  'approved + pending',
);
assertEqual(
  deriveOrderStatus([{ status: 'approved' }, { status: 'rejected' }]),
  'partial',
  'approved + rejected',
);
assertEqual(deriveOrderStatus([{ status: 'approved' }]), 'approved', 'all approved');
assertEqual(
  deriveOrderStatus([{ status: 'pending' }, { status: 'rejected' }]),
  'pending',
  'pending + rejected is not partial',
);
assertEqual(
  displayOrderStatus({ status: 'approved', items: [] }),
  'approved',
  'empty items keep stored status',
);
assertEqual(
  displayOrderStatus({
    status: 'pending',
    items: [{ status: 'approved' }, { status: 'pending' }],
  }),
  'partial',
  'display mixed as partial',
);

const partials = filterOrdersByDisplayStatus(
  [
    { status: 'pending', items: [{ status: 'pending' }] },
    { status: 'pending', items: [{ status: 'approved' }, { status: 'pending' }] },
  ],
  'partial',
);
assertEqual(partials.length, 1, 'filter partial');
assertEqual(partials[0].status, 'partial', 'filter rewrites status');

console.log('orderStatus tests passed');
