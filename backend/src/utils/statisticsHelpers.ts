import * as ExcelJS from 'exceljs';

export const GRADE_ORDER = ['유치부', '1학년', '2학년', '첫영성체', '4학년', '5학년', '6학년'];

export const GRADE_PREFIX: Record<string, string> = {
  유치부: '유',
  '1학년': '1',
  '2학년': '2',
  첫영성체: '첫',
  '4학년': '4',
  '5학년': '5',
  '6학년': '6',
};

export function roundAttendanceRate(presentCount: number, totalCount: number): number {
  if (totalCount <= 0) return 0;
  return Math.round((presentCount / totalCount) * 10000) / 100;
}

export function typeAttendanceSummary(totalCount: number, presentCount: number) {
  return {
    attendanceCount: totalCount,
    presentCount,
    absentCount: Math.max(0, totalCount - presentCount),
    attendanceRate: roundAttendanceRate(presentCount, totalCount),
  };
}

export function formatKst(date: Date, withTime = true, withSeconds = false): string {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${kst.getUTCFullYear()}-${pad(kst.getUTCMonth() + 1)}-${pad(kst.getUTCDate())}`;
  if (!withTime) return day;
  const hm = `${pad(kst.getUTCHours())}:${pad(kst.getUTCMinutes())}`;
  return withSeconds ? `${day} ${hm}:${pad(kst.getUTCSeconds())}` : `${day} ${hm}`;
}

export function assignStudentNumber(grade: string, counters: Record<string, number>): string {
  counters[grade] = (counters[grade] || 0) + 1;
  const prefix = GRADE_PREFIX[grade] || '기타';
  return `${prefix}-${counters[grade]}`;
}

export type TalentStudentInput = {
  id: string;
  name: string;
  baptismName: string | null;
  grade: string;
  talent: number;
  departmentNames: string;
};

export type TalentTransactionInput = {
  studentId: string;
  type: string;
  amount: number;
  reason: string;
  createdAt: Date;
};

export type TalentStudentRow = {
  studentNumber: string;
  name: string;
  baptismName: string;
  grade: string;
  department: string;
  currentTalent: number;
  earnedTalent: number;
  usedTalent: number;
  remainingTalent: number;
};

export type TalentUsedRow = {
  date: string;
  studentNumber: string;
  name: string;
  grade: string;
  usedAmount: number;
  reason: string;
  remainingAfter: number;
  sortAt: number;
};

export type TalentRemainingRow = {
  date: string;
  studentNumber: string;
  name: string;
  grade: string;
  typeLabel: string;
  amount: number;
  reason: string;
  remainingAfter: number;
  sortAt: number;
};

const TX_TYPE_LABEL: Record<string, string> = {
  earn: '획득',
  spend: '사용',
  adjust: '조정',
};

function isUsedTransaction(tx: TalentTransactionInput): boolean {
  return tx.type === 'spend' || tx.amount < 0;
}

export function buildTalentExcelData(
  students: TalentStudentInput[],
  transactions: TalentTransactionInput[]
): {
  currentRows: TalentStudentRow[];
  usedRows: TalentUsedRow[];
  remainingRows: TalentRemainingRow[];
} {
  const counters: Record<string, number> = {};
  const studentMeta = new Map<
    string,
    { studentNumber: string; name: string; grade: string }
  >();

  const sortedStudents = [...students].sort((a, b) => {
    const gradeDiff = GRADE_ORDER.indexOf(a.grade) - GRADE_ORDER.indexOf(b.grade);
    if (gradeDiff !== 0) return gradeDiff;
    return a.name.localeCompare(b.name, 'ko');
  });

  const txsByStudent = new Map<string, TalentTransactionInput[]>();
  for (const tx of transactions) {
    const list = txsByStudent.get(tx.studentId) || [];
    list.push(tx);
    txsByStudent.set(tx.studentId, list);
  }

  const currentRows: TalentStudentRow[] = [];
  const usedRows: TalentUsedRow[] = [];
  const remainingRows: TalentRemainingRow[] = [];

  for (const student of sortedStudents) {
    const studentNumber = assignStudentNumber(student.grade, counters);
    studentMeta.set(student.id, {
      studentNumber,
      name: student.name,
      grade: student.grade,
    });

    const studentTxs = [...(txsByStudent.get(student.id) || [])].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
    );

    let running = 0;
    let earnedTalent = 0;
    let usedTalent = 0;

    for (const tx of studentTxs) {
      running += tx.amount;
      if (tx.amount > 0) earnedTalent += tx.amount;
      if (isUsedTransaction(tx)) usedTalent += Math.abs(tx.amount);

      const meta = { studentNumber, name: student.name, grade: student.grade };
      const sortAt = tx.createdAt.getTime();
      remainingRows.push({
        date: formatKst(tx.createdAt, true, true),
        ...meta,
        typeLabel: TX_TYPE_LABEL[tx.type] || tx.type,
        amount: tx.amount,
        reason: tx.reason,
        remainingAfter: running,
        sortAt,
      });

      if (isUsedTransaction(tx)) {
        usedRows.push({
          date: formatKst(tx.createdAt, true, true),
          ...meta,
          usedAmount: Math.abs(tx.amount),
          reason: tx.reason,
          remainingAfter: running,
          sortAt,
        });
      }
    }

    currentRows.push({
      studentNumber,
      name: student.name,
      baptismName: student.baptismName || '',
      grade: student.grade,
      department: student.departmentNames,
      currentTalent: student.talent,
      earnedTalent,
      usedTalent,
      remainingTalent: student.talent,
    });
  }

  const newestFirst = (
    a: { sortAt: number; studentNumber: string },
    b: { sortAt: number; studentNumber: string },
  ) => b.sortAt - a.sortAt || a.studentNumber.localeCompare(b.studentNumber, 'ko');
  usedRows.sort(newestFirst);
  remainingRows.sort(newestFirst);

  return { currentRows, usedRows, remainingRows };
}

function styleHeader(sheet: ExcelJS.Worksheet, argb: string) {
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb },
  };
}

export async function buildTalentWorkbook(
  students: TalentStudentInput[],
  transactions: TalentTransactionInput[]
): Promise<ExcelJS.Workbook> {
  const { currentRows, usedRows, remainingRows } = buildTalentExcelData(students, transactions);
  const workbook = new ExcelJS.Workbook();

  const currentSheet = workbook.addWorksheet('현재달란트');
  currentSheet.columns = [
    { header: '번호', key: 'studentNumber', width: 10 },
    { header: '이름', key: 'name', width: 12 },
    { header: '세례명', key: 'baptismName', width: 12 },
    { header: '학년', key: 'grade', width: 12 },
    { header: '부서', key: 'department', width: 18 },
    { header: '현재 달란트', key: 'currentTalent', width: 14 },
    { header: '총 획득', key: 'earnedTalent', width: 12 },
    { header: '총 사용', key: 'usedTalent', width: 12 },
    { header: '남은 달란트', key: 'remainingTalent', width: 14 },
  ];
  currentRows.forEach((row) => currentSheet.addRow(row));
  styleHeader(currentSheet, 'FFFDE8C0');

  const usedSheet = workbook.addWorksheet('사용내역');
  usedSheet.columns = [
    { header: '날짜', key: 'date', width: 20 },
    { header: '번호', key: 'studentNumber', width: 10 },
    { header: '이름', key: 'name', width: 12 },
    { header: '학년', key: 'grade', width: 12 },
    { header: '사용한 달란트', key: 'usedAmount', width: 16 },
    { header: '사유', key: 'reason', width: 36 },
    { header: '사용 후 남은 달란트', key: 'remainingAfter', width: 20 },
  ];
  usedRows.forEach((row) => usedSheet.addRow(row));
  styleHeader(usedSheet, 'FFF8D7DA');

  const remainingSheet = workbook.addWorksheet('남은달란트내역');
  remainingSheet.columns = [
    { header: '날짜', key: 'date', width: 20 },
    { header: '번호', key: 'studentNumber', width: 10 },
    { header: '이름', key: 'name', width: 12 },
    { header: '학년', key: 'grade', width: 12 },
    { header: '유형', key: 'typeLabel', width: 10 },
    { header: '변동', key: 'amount', width: 10 },
    { header: '사유', key: 'reason', width: 36 },
    { header: '남은 달란트', key: 'remainingAfter', width: 14 },
  ];
  remainingRows.forEach((row) => remainingSheet.addRow(row));
  styleHeader(remainingSheet, 'FFD4EDDA');

  return workbook;
}
