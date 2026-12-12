import assert from 'node:assert/strict';
import {
  canCreateOrderForProduct,
  parseOptionalBoolean,
  soldOutOrderError,
} from './shopSoldOut';

assert.equal(parseOptionalBoolean(undefined), undefined);
assert.equal(parseOptionalBoolean(null), undefined);
assert.equal(parseOptionalBoolean(''), undefined);
assert.equal(parseOptionalBoolean(true), true);
assert.equal(parseOptionalBoolean(false), false);
assert.equal(parseOptionalBoolean('true'), true);
assert.equal(parseOptionalBoolean('false'), false);
assert.equal(parseOptionalBoolean(1), true);
assert.equal(parseOptionalBoolean(0), false);
assert.equal(parseOptionalBoolean('nope'), undefined);

assert.equal(soldOutOrderError('노트'), "'노트'은(는) 품절입니다.");

assert.equal(canCreateOrderForProduct({ isActive: true, isSoldOut: false }), true);
assert.equal(canCreateOrderForProduct({ isActive: true, isSoldOut: true }), false);
assert.equal(canCreateOrderForProduct({ isActive: false, isSoldOut: false }), false);
assert.equal(canCreateOrderForProduct({ isActive: false, isSoldOut: true }), false);

console.log('shopSoldOut tests passed');
