import assert from 'node:assert/strict';
import {
  normalizeNoticeBody,
  normalizeNoticeTitle,
  parsePublishedFlag,
} from './shopNoticePayload';

assert.equal(normalizeNoticeTitle('  오픈 안내  '), '오픈 안내');
assert.equal(normalizeNoticeTitle(''), null);
assert.equal(normalizeNoticeTitle(null), null);
assert.equal(normalizeNoticeTitle('a'.repeat(90))?.length, 80);

assert.equal(normalizeNoticeBody('  본문  '), '본문');
assert.equal(normalizeNoticeBody('   '), null);
assert.equal(normalizeNoticeBody(12), null);

assert.equal(parsePublishedFlag(undefined, true), true);
assert.equal(parsePublishedFlag(undefined, false), false);
assert.equal(parsePublishedFlag(true, false), true);
assert.equal(parsePublishedFlag(false, true), false);
assert.equal(parsePublishedFlag('false', true), false);
assert.equal(parsePublishedFlag('1', false), true);

console.log('shopNoticePayload tests passed');
