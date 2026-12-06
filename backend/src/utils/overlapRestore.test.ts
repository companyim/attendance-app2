import assert from 'node:assert/strict';
import {
  detectDepartmentOverwrite,
  overlapRestoreReason,
  parseOriginalDepartmentReward,
} from './overlapRestore';

assert.equal(parseOriginalDepartmentReward('부서 출석 보상 (복음퀴즈부)'), '복음퀴즈부');
assert.equal(parseOriginalDepartmentReward('부서 출석 보상 (성가대)'), '성가대');
assert.equal(parseOriginalDepartmentReward('부서 출석 보상 (복음퀴즈부) (겹침 복구)'), null);
assert.equal(parseOriginalDepartmentReward('교리 출석 보상 (5학년)'), null);

assert.deepEqual(
  detectDepartmentOverwrite({
    txType: 'earn',
    txReason: '부서 출석 보상 (복음퀴즈부)',
    attendanceStatus: 'present',
    attendanceType: 'department',
    currentDepartmentName: '전례부',
  }),
  { originalDepartmentName: '복음퀴즈부', currentDepartmentName: '전례부' },
);

assert.deepEqual(
  detectDepartmentOverwrite({
    txType: 'earn',
    txReason: '부서 출석 보상 (성가대)',
    attendanceStatus: 'present',
    attendanceType: 'department',
    currentDepartmentName: '복음퀴즈부',
  }),
  { originalDepartmentName: '성가대', currentDepartmentName: '복음퀴즈부' },
);

assert.equal(
  detectDepartmentOverwrite({
    txType: 'earn',
    txReason: '부서 출석 보상 (복음퀴즈부)',
    attendanceStatus: 'present',
    attendanceType: 'department',
    currentDepartmentName: '복음퀴즈부',
  }),
  null,
);

assert.equal(
  detectDepartmentOverwrite({
    txType: 'earn',
    txReason: '부서 출석 보상 (성가대)',
    attendanceStatus: 'absent',
    attendanceType: 'department',
    currentDepartmentName: '복음퀴즈부',
  }),
  null,
);

assert.equal(overlapRestoreReason('복음퀴즈부'), '부서 출석 보상 (복음퀴즈부) (겹침 복구)');

console.log('overlapRestore tests passed');
