import assert from 'node:assert/strict';
import { attendanceDateKey, buildAttendanceScopeKey } from './attendanceScope';

const studentId = 'student-1';
const date = '2026-12-06';
const gospelQuizId = 'dept-gospel';
const choirId = 'dept-choir';

assert.equal(attendanceDateKey(date), '2026-12-06');
assert.equal(attendanceDateKey(`${date}T00:00:00.000Z`), '2026-12-06');

const gospelKey = buildAttendanceScopeKey(studentId, date, 'department', gospelQuizId);
const choirKey = buildAttendanceScopeKey(studentId, date, 'department', choirId);
const doctrineKey = buildAttendanceScopeKey(studentId, date, 'doctrine');
const massKey = buildAttendanceScopeKey(studentId, date, 'mass');

assert.equal(gospelKey, 'student-1|2026-12-06|department|dept-gospel');
assert.equal(choirKey, 'student-1|2026-12-06|department|dept-choir');
assert.notEqual(gospelKey, choirKey);
assert.notEqual(gospelKey, doctrineKey);
assert.notEqual(doctrineKey, massKey);
assert.equal(
  buildAttendanceScopeKey(studentId, date, 'department'),
  'student-1|2026-12-06|department',
);

console.log('attendanceScope tests passed');
