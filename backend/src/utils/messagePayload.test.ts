import assert from 'node:assert/strict';
import {
  normalizeMessageBody,
  normalizeMessageTitle,
  uniqueStudentIds,
} from './messagePayload';

assert.equal(normalizeMessageTitle('  공지  '), '공지');
assert.equal(normalizeMessageTitle(''), null);
assert.equal(normalizeMessageTitle(null), null);
assert.equal(normalizeMessageTitle('a'.repeat(90))?.length, 80);

assert.equal(normalizeMessageBody('  본문  '), '본문');
assert.equal(normalizeMessageBody('   '), null);

assert.deepEqual(uniqueStudentIds(['a', 'b', 'a', '  ']), ['a', 'b']);
assert.deepEqual(uniqueStudentIds('nope'), []);

console.log('messagePayload tests passed');
