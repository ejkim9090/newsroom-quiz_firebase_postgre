import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export const ADMIN_EMAIL = 'ej.kh.kim@gmail.com';

export function isAdminEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === ADMIN_EMAIL;
}

export async function getOrCreateUser(uid: string, email: string, photoUrl?: string | null) {
  const normalizedEmail = email.trim().toLowerCase();
  const adminFlag = isAdminEmail(normalizedEmail);

  try {
    // 1. Check if a user already exists with this email (e.g., seeded admin row)
    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existingByEmail.length > 0) {
      const existing = existingByEmail[0];
      if (
        existing.uid !== uid ||
        existing.isAdmin !== adminFlag ||
        (photoUrl && existing.photoUrl !== photoUrl)
      ) {
        const updated = await db
          .update(users)
          .set({
            uid,
            isAdmin: adminFlag,
            photoUrl: photoUrl ?? existing.photoUrl,
          })
          .where(eq(users.id, existing.id))
          .returning();
        return updated[0];
      }
      return existing;
    }

    // 2. Concurrent-safe upsert by uid
    const inserted = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        isAdmin: adminFlag,
        photoUrl: photoUrl ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          isAdmin: adminFlag,
          photoUrl: photoUrl ?? null,
        },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('사용자 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.', {
      cause: error,
    });
  }
}

export async function getUserByUid(uid: string) {
  try {
    const result = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return result[0] ?? null;
  } catch (error) {
    console.error('Database query failed in getUserByUid:', error);
    throw new Error('사용자 조회 중 오류가 발생했습니다.', { cause: error });
  }
}
