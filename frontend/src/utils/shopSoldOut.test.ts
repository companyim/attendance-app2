import { isAddToCartBlocked, isSoldOutProduct } from './shopSoldOut';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)} but got ${String(actual)}`);
  }
}

assertEqual(isSoldOutProduct({}), false, 'missing isSoldOut');
assertEqual(isSoldOutProduct({ isSoldOut: false }), false, 'isSoldOut false');
assertEqual(isSoldOutProduct({ isSoldOut: true }), true, 'isSoldOut true');

assertEqual(isAddToCartBlocked({ stock: 0 }, 3), false, 'stock 0 unlimited');
assertEqual(isAddToCartBlocked({ stock: 0, isSoldOut: false }, 3), false, 'unlimited not sold out');
assertEqual(isAddToCartBlocked({ stock: 0, isSoldOut: true }, 0), true, 'sold out checkbox');
assertEqual(isAddToCartBlocked({ stock: 2 }, 0), false, 'limited stock available');
assertEqual(isAddToCartBlocked({ stock: 2 }, 2), true, 'cart filled remaining stock');
assertEqual(isAddToCartBlocked({ stock: 2, isSoldOut: true }, 0), true, 'sold out wins over stock');

console.log('shopSoldOut tests passed');
