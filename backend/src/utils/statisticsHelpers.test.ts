import assert from 'node:assert/strict';
import {
  roundAttendanceRate,
  typeAttendanceSummary,
  buildTalentExcelData,
  buildTalentWorkbook,
  TalentStudentInput,
  TalentTransactionInput,
} from './statisticsHelpers';

assert.equal(roundAttendanceRate(0, 0), 0);
assert.equal(roundAttendanceRate(1, 2), 50);
assert.equal(roundAttendanceRate(6498, 9193), 70.68);

const doctrine = typeAttendanceSummary(100, 80);
assert.equal(doctrine.attendanceCount, 100);
assert.equal(doctrine.presentCount, 80);
assert.equal(doctrine.absentCount, 20);
assert.equal(doctrine.attendanceRate, 80);

const mass = typeAttendanceSummary(50, 0);
assert.equal(mass.attendanceRate, 0);
assert.equal(mass.absentCount, 50);

const students: TalentStudentInput[] = [
  {
    id: 's1',
    name: '김출석',
    baptismName: '베드로',
    grade: '1학년',
    talent: 7,
    departmentNames: '성가대',
  },
  {
    id: 's2',
    name: '이미사',
    baptismName: null,
    grade: '2학년',
    talent: 0,
    departmentNames: '',
  },
];

const transactions: TalentTransactionInput[] = [
  {
    studentId: 's1',
    type: 'earn',
    amount: 10,
    reason: '교리 출석',
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
  },
  {
    studentId: 's1',
    type: 'spend',
    amount: -3,
    reason: '상품 신청: 노트',
    createdAt: new Date('2026-12-02T00:00:00.000Z'),
  },
  {
    studentId: 's2',
    type: 'adjust',
    amount: -1,
    reason: '관리자 차감',
    createdAt: new Date('2026-12-03T00:00:00.000Z'),
  },
];

const { currentRows, usedRows, remainingRows } = buildTalentExcelData(students, transactions);

assert.equal(currentRows.length, 2);
assert.equal(currentRows[0].name, '김출석');
assert.equal(currentRows[0].currentTalent, 7);
assert.equal(currentRows[0].earnedTalent, 10);
assert.equal(currentRows[0].usedTalent, 3);
assert.equal(currentRows[0].remainingTalent, 7);
assert.equal(currentRows[1].usedTalent, 1);
assert.equal(currentRows[1].earnedTalent, 0);

assert.equal(usedRows.length, 2);
assert.ok(usedRows.some((row) => row.name === '김출석' && row.usedAmount === 3 && row.remainingAfter === 7));
assert.ok(usedRows.some((row) => row.name === '이미사' && row.usedAmount === 1));

assert.equal(remainingRows.length, 3);
const kimRemaining = remainingRows.filter((row) => row.name === '김출석');
assert.equal(kimRemaining.length, 2);
assert.ok(kimRemaining.some((row) => row.typeLabel === '획득' && row.remainingAfter === 10));
assert.ok(kimRemaining.some((row) => row.typeLabel === '사용' && row.remainingAfter === 7));

async function assertWorkbook() {
  const workbook = await buildTalentWorkbook(students, transactions);
  assert.deepEqual(
    workbook.worksheets.map((sheet) => sheet.name),
    ['현재달란트', '사용내역', '남은달란트내역']
  );
  assert.equal(workbook.getWorksheet('현재달란트')?.rowCount, 3);
  assert.equal(workbook.getWorksheet('사용내역')?.rowCount, 3);
  assert.equal(workbook.getWorksheet('남은달란트내역')?.rowCount, 4);
  console.log('statisticsHelpers tests passed');
}

assertWorkbook().catch((error) => {
  console.error(error);
  process.exit(1);
});
