export const OVERLAP_RESTORE_MARKER = '겹침 복구';

/** 부서 출석 보상 사유에서 원래 부서명을 뽑는다. 복구 트랜잭션은 제외. */
export function parseOriginalDepartmentReward(reason: string): string | null {
  if (!reason || reason.includes(OVERLAP_RESTORE_MARKER)) return null;
  const match = /^부서 출석 보상 \((.+)\)$/.exec(reason);
  return match?.[1] ?? null;
}

export function overlapRestoreReason(departmentName: string): string {
  return `부서 출석 보상 (${departmentName}) (${OVERLAP_RESTORE_MARKER})`;
}

/**
 * 달란트 사유 부서와 현재 출석 부서가 다르면, 같은 날 다른 부서가 덮어쓴 경우.
 * 출석이 present 일 때만 복구 대상으로 본다.
 */
export function detectDepartmentOverwrite(input: {
  txType: string;
  txReason: string;
  attendanceStatus?: string | null;
  attendanceType?: string | null;
  currentDepartmentName?: string | null;
}): { originalDepartmentName: string; currentDepartmentName: string } | null {
  if (input.txType !== 'earn') return null;
  if (input.attendanceType && input.attendanceType !== 'department') return null;
  if (input.attendanceStatus !== 'present') return null;
  const originalDepartmentName = parseOriginalDepartmentReward(input.txReason);
  const currentDepartmentName = input.currentDepartmentName || null;
  if (!originalDepartmentName || !currentDepartmentName) return null;
  if (originalDepartmentName === currentDepartmentName) return null;
  return { originalDepartmentName, currentDepartmentName };
}
