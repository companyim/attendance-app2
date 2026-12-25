const { Client } = require('pg');

async function migrateDepartmentJoin(client) {
  const { rows } = await client.query(`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'students' AND column_name = 'department_id'
  `);

  if (rows.length === 0) {
    console.log('[PreBuild] department_id already removed - skip department join migration');
    return;
  }

  console.log('[PreBuild] Migrating department_id -> student_departments...');

  await client.query(`
    CREATE TABLE IF NOT EXISTS "student_departments" (
      "id" TEXT NOT NULL,
      "student_id" TEXT NOT NULL,
      "department_id" TEXT NOT NULL,
      "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "student_departments_pkey" PRIMARY KEY ("id")
    )
  `);

  await client.query(`
    INSERT INTO "student_departments" ("id", "student_id", "department_id")
    SELECT gen_random_uuid()::text, "id", "department_id"
    FROM "students"
    WHERE "department_id" IS NOT NULL
    ON CONFLICT DO NOTHING
  `);

  await client.query(`CREATE UNIQUE INDEX IF NOT EXISTS "student_departments_student_id_department_id_key" ON "student_departments"("student_id", "department_id")`);
  await client.query(`CREATE INDEX IF NOT EXISTS "student_departments_student_id_idx" ON "student_departments"("student_id")`);
  await client.query(`CREATE INDEX IF NOT EXISTS "student_departments_department_id_idx" ON "student_departments"("department_id")`);

  try { await client.query(`ALTER TABLE "student_departments" ADD CONSTRAINT "student_departments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE`); } catch (_) {}
  try { await client.query(`ALTER TABLE "student_departments" ADD CONSTRAINT "student_departments_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE`); } catch (_) {}

  const count = await client.query(`SELECT count(*) as cnt FROM "student_departments"`);
  console.log(`[PreBuild] Migrated ${count.rows[0].cnt} department records`);
  console.log('[PreBuild] Migration complete - safe to drop department_id');
}

/**
 * prisma db push 가 scope_key unique 를 data-loss 로 막지 않도록,
 * 기존 출석 행에 키를 채우고 인덱스를 먼저 만든다. 출석 행은 삭제하지 않는다.
 */
async function migrateAttendanceScope(client) {
  const { rows } = await client.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'attendance'
  `);
  if (rows.length === 0) {
    console.log('[PreBuild] attendance table missing - skip scope_key migration');
    return;
  }

  await client.query(`ALTER TABLE "attendance" ADD COLUMN IF NOT EXISTS "scope_key" TEXT`);

  await client.query(`ALTER TABLE "attendance" DROP CONSTRAINT IF EXISTS "attendance_scope_key_key"`);
  await client.query(`DROP INDEX IF EXISTS "attendance_scope_key_key"`);

  const filled = await client.query(`
    UPDATE "attendance"
    SET "scope_key" = CASE
      WHEN "type" = 'department' AND "department_id" IS NOT NULL
        THEN "student_id" || '|' || to_char("date", 'YYYY-MM-DD') || '|department|' || "department_id"
      ELSE "student_id" || '|' || to_char("date", 'YYYY-MM-DD') || '|' || COALESCE("type", 'doctrine')
    END
    WHERE "scope_key" IS NULL OR "scope_key" = ''
  `);
  console.log(`[PreBuild] filled scope_key on ${filled.rowCount} attendance rows`);

  const dup = await client.query(`
    SELECT "scope_key", count(*)::int AS n
    FROM "attendance"
    WHERE "scope_key" IS NOT NULL
    GROUP BY "scope_key"
    HAVING count(*) > 1
  `);
  console.log(`[PreBuild] scope_key duplicate groups: ${dup.rows.length}`);

  if (dup.rows.length > 0) {
    const disambiguated = await client.query(`
      WITH ranked AS (
        SELECT id, scope_key,
          ROW_NUMBER() OVER (
            PARTITION BY scope_key
            ORDER BY CASE WHEN status = 'present' THEN 0 ELSE 1 END,
                     talent_given DESC,
                     created_at ASC,
                     id ASC
          ) AS rn
        FROM attendance
        WHERE scope_key IS NOT NULL
      )
      UPDATE attendance a
      SET scope_key = a.scope_key || '|' || a.id
      FROM ranked r
      WHERE a.id = r.id AND r.rn > 1
    `);
    console.log(`[PreBuild] disambiguated ${disambiguated.rowCount} duplicate scope_key rows (attendance kept)`);
  }

  const leftovers = await client.query(`
    UPDATE "attendance"
    SET "scope_key" = 'legacy|' || "id"
    WHERE "scope_key" IS NULL OR "scope_key" = ''
  `);
  if (leftovers.rowCount > 0) {
    console.log(`[PreBuild] filled ${leftovers.rowCount} leftover empty scope_key rows with legacy|id`);
  }

  await client.query(`CREATE UNIQUE INDEX IF NOT EXISTS "attendance_scope_key_key" ON "attendance"("scope_key")`);

  await client.query(`ALTER TABLE "attendance" DROP CONSTRAINT IF EXISTS "studentId_date_type"`);
  await client.query(`DROP INDEX IF EXISTS "studentId_date_type"`);
  await client.query(`DROP INDEX IF EXISTS "attendance_studentId_date_type_key"`);
  await client.query(`DROP INDEX IF EXISTS "attendance_student_id_date_type_key"`);

  console.log('[PreBuild] attendance scope_key migration complete');
}

/**
 * 신청 시 달란트 차감 표시 컬럼. 추가만 하고 행/잔액은 건드리지 않는다.
 * 실제 대기 주문 차감은 서버 기동 시 chargePendingOrderTalent 가 멱등으로 한다.
 */
async function migrateShopTalentChargeColumns(client) {
  const { rows: orderTable } = await client.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'orders'
  `);
  if (orderTable.length === 0) {
    console.log('[PreBuild] orders table missing - skip shop talent columns');
    return;
  }

  await client.query(`
    ALTER TABLE "orders"
    ADD COLUMN IF NOT EXISTS "talent_deducted" BOOLEAN NOT NULL DEFAULT false
  `);

  const { rows: txTable } = await client.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'talent_transactions'
  `);
  if (txTable.length === 0) {
    console.log('[PreBuild] talent_transactions table missing - skip order_id column');
    return;
  }

  await client.query(`
    ALTER TABLE "talent_transactions"
    ADD COLUMN IF NOT EXISTS "order_id" TEXT
  `);
  await client.query(`
    CREATE INDEX IF NOT EXISTS "talent_transactions_order_id_idx"
    ON "talent_transactions"("order_id")
  `);
  console.log('[PreBuild] shop talent charge columns ready');
}

/**
 * 학생→관리자 쪽지 구분 컬럼. 기존 행은 admin_to_student 로 두고 추가만 한다.
 */
async function migrateMessageDirection(client) {
  const { rows } = await client.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'messages'
  `);
  if (rows.length === 0) {
    console.log('[PreBuild] messages table missing - skip direction column');
    return;
  }

  await client.query(`
    ALTER TABLE "messages"
    ADD COLUMN IF NOT EXISTS "direction" TEXT NOT NULL DEFAULT 'admin_to_student'
  `);
  await client.query(`
    CREATE INDEX IF NOT EXISTS "messages_direction_idx" ON "messages"("direction")
  `);
  console.log('[PreBuild] messages.direction column ready');
}

/**
 * 주문 항목별 승인/거절 상태. 추가만 하고, 기존 항목은 주문 상태로 맞춘다.
 * 행 삭제 없이 컬럼만 더한다.
 */
async function migrateOrderItemStatus(client) {
  const { rows: itemTable } = await client.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'order_items'
  `);
  if (itemTable.length === 0) {
    console.log('[PreBuild] order_items table missing - skip item status');
    return;
  }

  await client.query(`
    ALTER TABLE "order_items"
    ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'pending'
  `);
  await client.query(`
    ALTER TABLE "order_items"
    ADD COLUMN IF NOT EXISTS "admin_memo" TEXT
  `);
  await client.query(`
    CREATE INDEX IF NOT EXISTS "order_items_status_idx" ON "order_items"("status")
  `);

  const backfilled = await client.query(`
    UPDATE "order_items" AS oi
    SET "status" = o."status"
    FROM "orders" AS o
    WHERE oi."order_id" = o."id"
      AND o."status" IN ('approved', 'rejected', 'cancelled')
      AND oi."status" = 'pending'
  `);
  console.log(`[PreBuild] order_items.status ready (backfilled ${backfilled.rowCount} rows from order status)`);
}

/**
 * 승인 항목과 대기·거절·취소 항목이 섞인 주문을 부분 승인으로 맞춘다.
 * 항목이 없는 옛 승인 건은 그대로 둔다.
 */
async function migratePartialOrderStatus(client) {
  const { rows: orderTable } = await client.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'orders'
  `);
  if (orderTable.length === 0) {
    console.log('[PreBuild] orders table missing - skip partial status');
    return;
  }

  const { rows: itemCols } = await client.query(`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'order_items' AND column_name = 'status'
  `);
  if (itemCols.length === 0) {
    console.log('[PreBuild] order_items.status missing - skip partial status');
    return;
  }

  const updated = await client.query(`
    UPDATE "orders" AS o
    SET "status" = 'partial', "updated_at" = CURRENT_TIMESTAMP
    WHERE EXISTS (
      SELECT 1 FROM "order_items" i
      WHERE i."order_id" = o."id" AND i."status" = 'approved'
    )
    AND EXISTS (
      SELECT 1 FROM "order_items" i
      WHERE i."order_id" = o."id" AND i."status" <> 'approved'
    )
    AND o."status" IS DISTINCT FROM 'partial'
  `);
  console.log(`[PreBuild] orders.status partial backfill (${updated.rowCount} rows)`);
}

/**
 * 쇼핑몰 로그인 공지 테이블. 추가만 하고 기존 행은 건드리지 않는다.
 */
async function migrateShopNotices(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS "shop_notices" (
      "id" TEXT NOT NULL,
      "title" TEXT NOT NULL,
      "body" TEXT NOT NULL,
      "is_published" BOOLEAN NOT NULL DEFAULT true,
      "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "shop_notices_pkey" PRIMARY KEY ("id")
    )
  `);
  await client.query(`
    CREATE INDEX IF NOT EXISTS "shop_notices_is_published_idx"
    ON "shop_notices"("is_published")
  `);
  await client.query(`
    CREATE INDEX IF NOT EXISTS "shop_notices_created_at_idx"
    ON "shop_notices"("created_at" DESC)
  `);
  console.log('[PreBuild] shop_notices table ready');
}

/**
 * 상품사진 일회성 Cloudinary/DB 정리 마커. 컬럼만 추가한다.
 */
async function migrateShopImagePurgeId(client) {
  const { rows } = await client.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'shop_settings'
  `);
  if (rows.length === 0) {
    console.log('[PreBuild] shop_settings missing - skip shop_image_purge_id');
    return;
  }

  await client.query(`
    ALTER TABLE "shop_settings"
    ADD COLUMN IF NOT EXISTS "shop_image_purge_id" TEXT
  `);
  console.log('[PreBuild] shop_settings.shop_image_purge_id ready');
}

async function migrate() {
  const url = process.env.DATABASE_URL;
  if (!url || url.startsWith('file:')) {
    console.log('[PreBuild] SQLite or no DB - skip migration');
    return;
  }

  const client = new Client({ connectionString: url });
  await client.connect();

  try {
    await migrateDepartmentJoin(client);
    await migrateAttendanceScope(client);
    await migrateShopTalentChargeColumns(client);
    await migrateMessageDirection(client);
    await migrateShopNotices(client);
    await migrateOrderItemStatus(client);
    await migratePartialOrderStatus(client);
    await migrateShopImagePurgeId(client);
  } catch (err) {
    console.error('[PreBuild] Migration error:', err.message);
    process.exitCode = 1;
    throw err;
  } finally {
    await client.end();
  }
}

migrate().catch(e => { console.error(e); process.exit(1); });
