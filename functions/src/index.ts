import { onSchedule } from 'firebase-functions/v2/scheduler';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp, FieldValue } from 'firebase-admin/firestore';

initializeApp();

const DATABASE_ID = 'ai-studio-47809faf-40de-4dde-b218-c2bad1958a56';
const db = getFirestore(DATABASE_ID);

/**
 * Scheduled Cloud Function: runs every 6 hours on Firebase server time.
 * 1. Sends a 7-day expiry reminder notification to post owners.
 * 2. Automatically marks posts past 90 days as `status: 'expired'` so they stay hidden from public feed.
 */
export const processPostExpirations = onSchedule('every 6 hours', async () => {
  const now = Timestamp.now();
  const sevenDaysLater = Timestamp.fromMillis(now.toMillis() + 7 * 24 * 60 * 60 * 1000);

  // 1. Mark expired posts (expiresAt <= now)
  const expiredSnap = await db
    .collection('posts')
    .where('status', '==', 'active')
    .where('expiresAt', '<=', now)
    .limit(400)
    .get();

  if (!expiredSnap.empty) {
    const batch = db.batch();
    for (const docSnap of expiredSnap.docs) {
      const data = docSnap.data();
      batch.update(docSnap.ref, {
        status: 'expired',
        updatedAt: FieldValue.serverTimestamp(),
      });

      const notifId = `exp_${docSnap.id}_${data.renewCount ?? 0}`;
      batch.set(
        db.collection('notifications').doc(notifId),
        {
          notifId,
          userId: data.ownerId,
          postId: docSnap.id,
          postTitle: String(data.title || '').slice(0, 120),
          type: 'expired',
          message: `Postingan "${data.title}" telah melewati masa berlaku 90 hari dan disembunyikan dari publik. Aktifkan kembali gratis kapan saja.`,
          read: false,
          createdAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
    await batch.commit();
  }

  // 2. Notify owners 7 days before expiry
  const soonSnap = await db
    .collection('posts')
    .where('status', '==', 'active')
    .where('expiresAt', '>', now)
    .where('expiresAt', '<=', sevenDaysLater)
    .limit(400)
    .get();

  if (!soonSnap.empty) {
    const batch = db.batch();
    for (const docSnap of soonSnap.docs) {
      const data = docSnap.data();
      const notifId = `soon_${docSnap.id}_${data.renewCount ?? 0}`;
      const notifRef = db.collection('notifications').doc(notifId);
      const existingNotif = await notifRef.get();
      if (!existingNotif.exists) {
        batch.set(notifRef, {
          notifId,
          userId: data.ownerId,
          postId: docSnap.id,
          postTitle: String(data.title || '').slice(0, 120),
          type: 'expiring_soon',
          message: `Postingan "${data.title}" akan kedaluwarsa dalam <= 7 hari. Perpanjang gratis 90 hari agar tetap tampil.`,
          read: false,
          createdAt: FieldValue.serverTimestamp(),
        });
      }
    }
    await batch.commit();
  }
});
