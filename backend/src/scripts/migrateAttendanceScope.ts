import prisma from '../config/database';

/**
 * 부서 출석이 학생+날짜+타입당 1건이던 제약을 풀어
 * 복음퀴즈부와 다른 부서 출석이 같은 날 공존하도록 scope_key 를 채운다.
 */
export async function migrateAttendanceScope() {
  const url = process.env.DATABASE_URL?.trim() || '';
  if (!url || url.startsWith('file:')) {
    console.log('[Migration] SQLite 환경 - attendance scope_key 마이그레이션 스킵');
    return;
  }

  try {
    await prisma.$executeRawUnsafe(`
      ALTER TABLE "attendance" ADD COLUMN IF NOT EXISTS "scope_key" TEXT
    `);
    await prisma.$executeRawUnsafe(`ALTER TABLE "attendance" DROP CONSTRAINT IF EXISTS "attendance_scope_key_key"`);
    await prisma.$executeRawUnsafe(`DROP INDEX IF EXISTS "attendance_scope_key_key"`);

    await prisma.$executeRawUnsafe(`
      UPDATE "attendance"
      SET "scope_key" = CASE
        WHEN "type" = 'department' AND "department_id" IS NOT NULL
          THEN "student_id" || '|' || to_char("date", 'YYYY-MM-DD') || '|department|' || "department_id"
        ELSE "student_id" || '|' || to_char("date", 'YYYY-MM-DD') || '|' || COALESCE("type", 'doctrine')
      END
      WHERE "scope_key" IS NULL OR "scope_key" = ''
    `);

    await prisma.$executeRawUnsafe(`
      UPDATE "attendance"
      SET "scope_key" = "scope_key" || '|' || "id"
      WHERE "id" IN (
        SELECT id FROM (
          SELECT id, ROW_NUMBER() OVER (
            PARTITION BY scope_key
            ORDER BY CASE WHEN status = 'present' THEN 0 ELSE 1 END, talent_given DESC, created_at ASC, id ASC
          ) AS rn
          FROM attendance
          WHERE scope_key IS NOT NULL
        ) ranked
        WHERE rn > 1
      )
    `);

    await prisma.$executeRawUnsafe(`
      UPDATE "attendance"
      SET "scope_key" = 'legacy|' || "id"
      WHERE "scope_key" IS NULL OR "scope_key" = ''
    `);

    await prisma.$executeRawUnsafe(`
      CREATE UNIQUE INDEX IF NOT EXISTS "attendance_scope_key_key" ON "attendance"("scope_key")
    `);

    await prisma.$executeRawUnsafe(`ALTER TABLE "attendance" DROP CONSTRAINT IF EXISTS "studentId_date_type"`);
    await prisma.$executeRawUnsafe(`DROP INDEX IF EXISTS "studentId_date_type"`);
    await prisma.$executeRawUnsafe(`DROP INDEX IF EXISTS "attendance_studentId_date_type_key"`);
    await prisma.$executeRawUnsafe(`DROP INDEX IF EXISTS "attendance_student_id_date_type_key"`);

    console.log('[Migration] attendance scope_key 마이그레이션 완료');
  } catch (error: any) {
    console.error('[Migration] attendance scope_key 오류:', error.message);
  }
}
