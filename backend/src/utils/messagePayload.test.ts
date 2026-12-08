import assert from 'node:assert/strict';
import {
  MESSAGE_DIRECTION,
  isStudentToAdmin,
  normalizeMessageBody,
  normalizeMessageTitle,
  parseMessageDirection,
  studentSendTitle,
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

assert.equal(parseMessageDirection(undefined), MESSAGE_DIRECTION.ADMIN_TO_STUDENT);
assert.equal(parseMessageDirection('student_to_admin'), MESSAGE_DIRECTION.STUDENT_TO_ADMIN);
assert.equal(parseMessageDirection('nope'), MESSAGE_DIRECTION.ADMIN_TO_STUDENT);
assert.equal(studentSendTitle('  질문  '), '질문');
assert.equal(studentSendTitle('   '), '학생 쪽지');
assert.equal(isStudentToAdmin('student_to_admin'), true);
assert.equal(isStudentToAdmin('admin_to_student'), false);

console.log('messagePayload tests passed');
