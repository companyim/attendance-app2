import assert from 'node:assert/strict';
import {
  TALENT_CATEGORIES,
  categoryFromTalentPrice,
  compareCategories,
  shopFilterCategories,
} from './shopCategories';

assert.equal(categoryFromTalentPrice(0), '0~20달란트');
assert.equal(categoryFromTalentPrice(1), '0~20달란트');
assert.equal(categoryFromTalentPrice(20), '0~20달란트');
assert.equal(categoryFromTalentPrice(21), '21~40달란트');
assert.equal(categoryFromTalentPrice(40), '21~40달란트');
assert.equal(categoryFromTalentPrice(41), '41~60달란트');
assert.equal(categoryFromTalentPrice(60), '41~60달란트');
assert.equal(categoryFromTalentPrice(61), '61~80달란트');
assert.equal(categoryFromTalentPrice(80), '61~80달란트');
assert.equal(categoryFromTalentPrice(81), '81~100달란트');
assert.equal(categoryFromTalentPrice(89), '81~100달란트');
assert.equal(categoryFromTalentPrice(100), '81~100달란트');
assert.equal(categoryFromTalentPrice(101), '101개 이상');
assert.equal(categoryFromTalentPrice(999), '101개 이상');
assert.equal(categoryFromTalentPrice(Number.NaN), '0~20달란트');

assert.deepEqual(TALENT_CATEGORIES, [
  '0~20달란트',
  '21~40달란트',
  '41~60달란트',
  '61~80달란트',
  '81~100달란트',
  '101개 이상',
]);

const sorted = ['101개 이상', '0~20달란트', '장난감', '41~60달란트'].sort(compareCategories);
assert.deepEqual(sorted, ['0~20달란트', '41~60달란트', '101개 이상', '장난감']);

assert.deepEqual(shopFilterCategories(['장난감', '0~20달란트', '문구']), [
  '0~20달란트',
  '21~40달란트',
  '41~60달란트',
  '61~80달란트',
  '81~100달란트',
  '101개 이상',
  '문구',
  '장난감',
]);

console.log('shopCategories tests passed');
