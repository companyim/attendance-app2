import prisma from '../config/database';
import { attendanceDateKey, buildAttendanceScopeKey } from '../utils/attendanceScope';
import { detectDepartmentOverwrite, overlapRestoreReason, OVERLAP_RESTORE_MARKER } from '../utils/overlapRestore';

export type OverlapRestoreSummary = {
  scanned: number;
  gospelAttendanceCreated: number;
  gospelTalentGranted: number;
  otherAttendanceCreated: number;
  otherTalentGranted: number;
  recoveredTotal: number;
  gospelTalentTotal: number;
  dates: string[];
  items: Array<{
    studentName: string;
    date: string;
    restoredDepartment: string;
    grantedDepartment: string;
  }>;
};

/**
 * 달란트 사유 부서와 현재 출석 부서가 다른 present 기록을 덮어쓰기로 보고,
 * 원래 부서 출석을 되살리고 살아남은 부서에 달란트 +1 을 준다.
 */
export async function restoreDepartmentOverlap(): Promise<OverlapRestoreSummary> {
  const empty: OverlapRestoreSummary = {
    scanned: 0,
    gospelAttendanceCreated: 0,
    gospelTalentGranted: 0,
    otherAttendanceCreated: 0,
    otherTalentGranted: 0,
    recoveredTotal: 0,
    gospelTalentTotal: 0,
    dates: [],
    items: [],
  };

  const url = process.env.DATABASE_URL?.trim() || '';
  if (!url || url.startsWith('file:')) {
    console.log('[OverlapRestore] SQLite 환경 - 스킵');
    return empty;
  }

  const departments = await prisma.department.findMany();
  const departmentByName = new Map(departments.map((dept) => [dept.name, dept]));
  const gospel = departmentByName.get('복음퀴즈부');
  if (!gospel) {
    console.log('[OverlapRestore] 복음퀴즈부 없음 - 스킵');
    return empty;
  }

  const transactions = await prisma.talentTransaction.findMany({
    where: { type: 'earn', attendanceId: { not: null } },
    include: {
      attendance: { include: { department: true } },
      student: { select: { id: true, name: true } },
    },
  });

  const summary: OverlapRestoreSummary = { ...empty, dates: [], items: [] };
  const dates = new Set<string>();

  for (const tx of transactions) {
    const attendance = tx.attendance;
    if (!attendance) continue;
    summary.scanned += 1;

    const detected = detectDepartmentOverwrite({
      txType: tx.type,
      txReason: tx.reason,
      attendanceStatus: attendance.status,
      attendanceType: attendance.type,
      currentDepartmentName: attendance.department?.name,
    });
    if (!detected) continue;

    const originalDept = departmentByName.get(detected.originalDepartmentName);
    const currentDept = departmentByName.get(detected.currentDepartmentName);
    if (!originalDept || !currentDept || !attendance.departmentId) continue;

    const dateKey = attendanceDateKey(attendance.date);
    const recoverReason = overlapRestoreReason(detected.currentDepartmentName);

    try {
    await prisma.$transaction(async (db) => {
      const alreadyRecovered = await db.talentTransaction.findFirst({
        where: {
          studentId: attendance.studentId,
          attendanceId: attendance.id,
          reason: recoverReason,
        },
      });
      if (alreadyRecovered) return;

      let originalAttendance = await db.attendance.findFirst({
        where: {
          studentId: attendance.studentId,
          date: attendance.date,
          type: 'department',
          departmentId: originalDept.id,
        },
      });

      const createdOriginal = !originalAttendance;
      if (!originalAttendance) {
        originalAttendance = await db.attendance.create({
          data: {
            studentId: attendance.studentId,
            departmentId: originalDept.id,
            date: attendance.date,
            status: 'present',
            type: 'department',
            talentGiven: 1,
            scopeKey: buildAttendanceScopeKey(
              attendance.studentId,
              attendance.date,
              'department',
              originalDept.id,
            ),
          },
        });
      }

      if (tx.attendanceId === attendance.id && originalAttendance.id !== attendance.id) {
        await db.talentTransaction.update({
          where: { id: tx.id },
          data: { attendanceId: originalAttendance.id },
        });
      }

      await db.talentTransaction.create({
        data: {
          studentId: attendance.studentId,
          type: 'earn',
          amount: 1,
          reason: recoverReason,
          attendanceId: attendance.id,
        },
      });
      await db.student.update({
        where: { id: attendance.studentId },
        data: { talent: { increment: 1 } },
      });

      if (originalDept.id === gospel.id) {
        if (createdOriginal) summary.gospelAttendanceCreated += 1;
        summary.otherTalentGranted += 1;
      } else if (currentDept.id === gospel.id) {
        if (createdOriginal) summary.otherAttendanceCreated += 1;
        summary.gospelTalentGranted += 1;
      } else {
        if (createdOriginal) summary.otherAttendanceCreated += 1;
        summary.otherTalentGranted += 1;
      }

      dates.add(dateKey);
      summary.items.push({
        studentName: tx.student?.name || attendance.studentId,
        date: dateKey,
        restoredDepartment: detected.originalDepartmentName,
        grantedDepartment: detected.currentDepartmentName,
      });
    });
    } catch (error: any) {
      console.error(
        `[OverlapRestore] ${dateKey} ${tx.student?.name || attendance.studentId} 실패:`,
        error.message,
      );
    }
  }

  const recovered = await prisma.talentTransaction.findMany({
    where: { type: 'earn', reason: { contains: OVERLAP_RESTORE_MARKER } },
    include: { attendance: true },
  });
  summary.recoveredTotal = recovered.length;
  summary.gospelTalentTotal = recovered.filter((tx) => tx.reason.includes('복음퀴즈부')).length;
  for (const tx of recovered) {
    if (tx.attendance?.date) dates.add(attendanceDateKey(tx.attendance.date));
  }
  summary.dates = [...dates].sort();
  console.log(
    `[OverlapRestore] thisRun gospelAtt=${summary.gospelAttendanceCreated} gospelTalent=${summary.gospelTalentGranted} ` +
      `otherAtt=${summary.otherAttendanceCreated} otherTalent=${summary.otherTalentGranted} ` +
      `totalRecoverTx=${summary.recoveredTotal} gospelTalentTotal=${summary.gospelTalentTotal} dates=${summary.dates.join(',')}`,
  );
  for (const item of summary.items) {
    console.log(
      `[OverlapRestore] ${item.date} ${item.studentName}: ${item.restoredDepartment} 출석 복구, ${item.grantedDepartment} 달란트 +1`,
    );
  }
  return summary;
}
