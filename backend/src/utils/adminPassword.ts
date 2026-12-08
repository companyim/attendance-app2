import { timingSafeEqual } from 'crypto';
import bcrypt from 'bcrypt';
import type { PrismaClient } from '@prisma/client';

export function getAdminPasswordFromEnv(): string | undefined {
  const value = process.env.ADMIN_PASSWORD;
  if (!value) {
    return undefined;
  }
  return value;
}

export function passwordsEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export async function syncAdminPasswordHash(
  prisma: PrismaClient,
  password: string,
): Promise<void> {
  const existing = await prisma.adminAuth.findFirst();
  if (!existing) {
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.adminAuth.create({ data: { passwordHash } });
    return;
  }

  const matchesStored = await bcrypt.compare(password, existing.passwordHash);
  if (matchesStored) {
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.adminAuth.update({
    where: { id: existing.id },
    data: { passwordHash },
  });
}
