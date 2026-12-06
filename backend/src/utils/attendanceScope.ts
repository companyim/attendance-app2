/**
 * 출석 기록 고유 키.
 * 교리/미사는 학생+날짜+타입당 1건,
 * 부서 출석은 학생+날짜+부서당 1건 (복음퀴즈부와 다른 부서를 같은 날 각각 출석 가능).
 */
export function attendanceDateKey(date: string | Date): string {
  if (date instanceof Date) {
    return date.toISOString().split('T')[0];
  }
  return String(date).split('T')[0];
}

export function buildAttendanceScopeKey(
  studentId: string,
  date: string | Date,
  type: string,
  departmentId?: string | null,
): string {
  const dateKey = attendanceDateKey(date);
  if (type === 'department' && departmentId) {
    return `${studentId}|${dateKey}|department|${departmentId}`;
  }
  return `${studentId}|${dateKey}|${type}`;
}
