import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  getCountFromServer,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_ADMOB_CONFIG,
  VALIDATION_LIMITS,
  type AdMobConfig,
  type AppNotification,
  type JobPost,
  type PostReport,
  type PostType,
  type ReportReason,
  type ReportStatus,
  type UserProfile,
} from '../types/loker';
import {
  createNinetyDayExpiryTimestamp,
  isPostActuallyExpired,
  isPostExpiringSoon,
  getRemainingDays,
  toDate,
} from '../utils/dates';

function sortPostsByNewest(posts: JobPost[]): JobPost[] {
  return [...posts].sort((a, b) => {
    const timeA = toDate(a.createdAt)?.getTime() ?? Date.now();
    const timeB = toDate(b.createdAt)?.getTime() ?? Date.now();
    return timeB - timeA;
  });
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function sanitizeString(input: string, maxLen: number): string {
  return input.trim().slice(0, maxLen);
}

// --- USER PROFILE OPERATIONS ---
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createOrEnsureUserProfile(params: {
  uid: string;
  displayName: string;
  phoneNumber: string;
  photoUrl?: string;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  const cleanName = sanitizeString(params.displayName, VALIDATION_LIMITS.DISPLAY_NAME_MAX);
  if (cleanName.length < VALIDATION_LIMITS.DISPLAY_NAME_MIN) {
    throw new Error('Nama pengguna atau usaha minimal 2 karakter.');
  }

  try {
    const existing = await getDoc(doc(db, 'users', params.uid));
    if (existing.exists()) {
      return existing.data() as UserProfile;
    }

    const newProfile = {
      uid: params.uid,
      displayName: cleanName,
      phoneNumber: params.phoneNumber,
      photoUrl: sanitizeString(params.photoUrl || '', 2000),
      accountStatus: 'active' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'users', params.uid), newProfile);
    const createdSnap = await getDoc(doc(db, 'users', params.uid));
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName: string; photoUrl: string }
): Promise<void> {
  const path = `users/${uid}`;
  const cleanName = sanitizeString(updates.displayName, VALIDATION_LIMITS.DISPLAY_NAME_MAX);
  if (cleanName.length < VALIDATION_LIMITS.DISPLAY_NAME_MIN) {
    throw new Error('Nama pengguna minimal 2 karakter.');
  }
  const cleanPhoto = sanitizeString(updates.photoUrl, 2000);

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      photoUrl: cleanPhoto,
      updatedAt: serverTimestamp(),
    });

    // Keep owner's existing active/expired posts display info in sync
    const postsQ = query(
      collection(db, 'posts'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const postsSnap = await getDocs(postsQ);
    if (!postsSnap.empty) {
      const batch = writeBatch(db);
      for (const p of postsSnap.docs) {
        const d = p.data() as JobPost;
        if (d.status === 'active' || d.status === 'expired') {
          batch.update(p.ref, {
            ownerName: cleanName,
            ownerPhotoUrl: cleanPhoto,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAccountAndData(uid: string): Promise<void> {
  try {
    const postsQ = query(collection(db, 'posts'), where('ownerId', '==', uid), limit(100));
    const postsSnap = await getDocs(postsQ);
    for (const p of postsSnap.docs) {
      await deleteDoc(doc(db, 'posts', p.id, 'contact', 'whatsapp')).catch(() => {});
      await deleteDoc(p.ref);
    }

    const notifQ = query(collection(db, 'notifications'), where('userId', '==', uid), limit(100));
    const notifSnap = await getDocs(notifQ);
    for (const n of notifSnap.docs) {
      await deleteDoc(n.ref);
    }

    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

// --- POSTS OPERATIONS ---
export async function fetchPublicActivePosts(maxLimit = 100): Promise<JobPost[]> {
  const path = 'posts';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'active'),
      limit(maxLimit)
    );
    const snap = await getDocs(q);
    const active = snap.docs
      .map((d) => d.data() as JobPost)
      .filter((post) => !isPostActuallyExpired(post.expiresAt));
    return sortPostsByNewest(active);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribePublicActivePosts(
  onData: (posts: JobPost[]) => void,
  onError: (message: string) => void,
  maxLimit = 100
): Unsubscribe {
  const path = 'posts';
  const q = query(
    collection(db, path),
    where('status', '==', 'active'),
    limit(maxLimit)
  );
  return onSnapshot(
    q,
    (snap) => {
      const active = snap.docs
        .map((d) => d.data() as JobPost)
        .filter((post) => !isPostActuallyExpired(post.expiresAt));
      onData(sortPostsByNewest(active));
    },
    (error) => {
      onError(error instanceof Error ? error.message : 'Gagal memuat postingan publik.');
    }
  );
}

export async function fetchPostById(postId: string): Promise<JobPost | null> {
  const path = `posts/${postId}`;
  try {
    const snap = await getDoc(doc(db, 'posts', postId));
    if (!snap.exists()) return null;
    return snap.data() as JobPost;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPostWhatsappNumber(postId: string): Promise<string | null> {
  const path = `posts/${postId}/contact/whatsapp`;
  try {
    const snap = await getDoc(doc(db, 'posts', postId, 'contact', 'whatsapp'));
    if (!snap.exists()) return null;
    const data = snap.data() as { whatsappNumber?: string };
    return data.whatsappNumber || null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createJobPost(params: {
  postId?: string;
  ownerId: string;
  ownerName: string;
  ownerPhotoUrl: string;
  whatsappNumber: string;
  type: PostType;
  title: string;
  description: string;
  imageUrl: string;
  address: string;
  hasGps: boolean;
  approxLat: number | null;
  approxLng: number | null;
}): Promise<string> {
  const postId = params.postId || generateId('post');
  const title = sanitizeString(params.title, VALIDATION_LIMITS.TITLE_MAX);
  const description = sanitizeString(params.description, VALIDATION_LIMITS.DESCRIPTION_MAX);
  const address = sanitizeString(params.address, VALIDATION_LIMITS.ADDRESS_MAX);

  if (title.length < VALIDATION_LIMITS.TITLE_MIN) {
    throw new Error('Judul postingan minimal 5 karakter.');
  }
  if (description.length < VALIDATION_LIMITS.DESCRIPTION_MIN) {
    throw new Error('Deskripsi postingan minimal 10 karakter.');
  }
  if (address.length < VALIDATION_LIMITS.ADDRESS_MIN) {
    throw new Error('Lokasi kerja wajib diisi (minimal 3 karakter).');
  }
  if (!params.hasGps || params.approxLat === null || params.approxLng === null) {
    throw new Error('Tombol Lokasi Kerja GPS wajib diisi terlebih dahulu.');
  }

  try {
    const postPayload = {
      postId,
      ownerId: params.ownerId,
      ownerName: sanitizeString(params.ownerName, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
      ownerPhotoUrl: sanitizeString(params.ownerPhotoUrl, 2000),
      type: params.type,
      title,
      description,
      imageUrl: sanitizeString(params.imageUrl, 2000),
      address,
      hasGps: params.hasGps,
      approxLat: params.hasGps ? params.approxLat : null,
      approxLng: params.hasGps ? params.approxLng : null,
      status: 'active' as const,
      renewCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      expiresAt: createNinetyDayExpiryTimestamp(),
    };

    await setDoc(doc(db, 'posts', postId), postPayload);
    await setDoc(doc(db, 'posts', postId, 'contact', 'whatsapp'), {
      ownerId: params.ownerId,
      whatsappNumber: params.whatsappNumber,
      updatedAt: serverTimestamp(),
    });

    return postId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${postId}`);
  }
}

export async function updateJobPost(
  postId: string,
  updates: {
    type: PostType;
    title: string;
    description: string;
    imageUrl: string;
    address: string;
    hasGps: boolean;
    approxLat: number | null;
    approxLng: number | null;
    ownerName: string;
    ownerPhotoUrl: string;
  }
): Promise<void> {
  const path = `posts/${postId}`;
  const title = sanitizeString(updates.title, VALIDATION_LIMITS.TITLE_MAX);
  const description = sanitizeString(updates.description, VALIDATION_LIMITS.DESCRIPTION_MAX);
  const address = sanitizeString(updates.address, VALIDATION_LIMITS.ADDRESS_MAX);

  if (title.length < VALIDATION_LIMITS.TITLE_MIN) {
    throw new Error('Judul postingan minimal 5 karakter.');
  }
  if (description.length < VALIDATION_LIMITS.DESCRIPTION_MIN) {
    throw new Error('Deskripsi postingan minimal 10 karakter.');
  }
  if (address.length < VALIDATION_LIMITS.ADDRESS_MIN) {
    throw new Error('Lokasi kerja wajib diisi (minimal 3 karakter).');
  }

  try {
    await updateDoc(doc(db, 'posts', postId), {
      type: updates.type,
      title,
      description,
      imageUrl: sanitizeString(updates.imageUrl, 2000),
      address,
      hasGps: updates.hasGps,
      approxLat: updates.hasGps ? updates.approxLat : null,
      approxLng: updates.hasGps ? updates.approxLng : null,
      ownerName: sanitizeString(updates.ownerName, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
      ownerPhotoUrl: sanitizeString(updates.ownerPhotoUrl, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renewJobPost90Days(
  postId: string,
  currentRenewCount: number
): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      status: 'active',
      expiresAt: createNinetyDayExpiryTimestamp(),
      renewCount: currentRenewCount + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteJobPost(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId, 'contact', 'whatsapp')).catch(() => {});
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchMyPostsAndSyncLifecycle(uid: string): Promise<JobPost[]> {
  const path = 'posts';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const posts = sortPostsByNewest(snap.docs.map((d) => d.data() as JobPost));

    // Enforce server-time expiry cleanup & 7-day notification for owner's posts
    for (const post of posts) {
      if (post.status === 'active' && isPostActuallyExpired(post.expiresAt)) {
        await updateDoc(doc(db, 'posts', post.postId), {
          status: 'expired',
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        post.status = 'expired';
      } else if (post.status === 'active' && isPostExpiringSoon(post.expiresAt)) {
        const days = getRemainingDays(post.expiresAt);
        const notifId = `soon_${post.postId}_${post.renewCount}`;
        const notifRef = doc(db, 'notifications', notifId);
        const existingNotif = await getDoc(notifRef).catch(() => null);
        if (existingNotif && !existingNotif.exists()) {
          await setDoc(notifRef, {
            notifId,
            userId: uid,
            postId: post.postId,
            postTitle: post.title.slice(0, 120),
            type: 'expiring_soon',
            message: `Postingan "${post.title}" tersisa ${days} hari lagi sebelum otomatis disembunyikan. Perpanjang gratis 90 hari sekarang.`,
            read: false,
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
      }
    }

    return posts.filter((p) => p.status !== 'deleted');
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- NOTIFICATIONS ---
export async function fetchMyNotifications(uid: string): Promise<AppNotification[]> {
  const path = 'notifications';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AppNotification)
      .sort((a, b) => {
        const timeA = toDate(a.createdAt)?.getTime() ?? 0;
        const timeB = toDate(b.createdAt)?.getTime() ?? 0;
        return timeB - timeA;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  const path = `notifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'notifications', notifId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- REPORTS ---
export async function submitPostReport(params: {
  postId: string;
  postTitle: string;
  postOwnerId: string;
  reporterId: string;
  reason: ReportReason;
  details: string;
}): Promise<void> {
  const reportId = generateId('rep');
  const path = `reports/${reportId}`;
  try {
    await setDoc(doc(db, 'reports', reportId), {
      reportId,
      postId: params.postId,
      postTitle: sanitizeString(params.postTitle, VALIDATION_LIMITS.TITLE_MAX),
      postOwnerId: params.postOwnerId,
      reporterId: params.reporterId,
      reason: params.reason,
      details: sanitizeString(params.details, VALIDATION_LIMITS.REPORT_DETAILS_MAX),
      status: 'pending',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- ADMOB CONFIG ---
export async function fetchAdMobConfig(): Promise<AdMobConfig> {
  const path = 'appConfig/admob';
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'admob'));
    if (!snap.exists()) return DEFAULT_ADMOB_CONFIG;
    return snap.data() as AdMobConfig;
  } catch {
    return DEFAULT_ADMOB_CONFIG;
  }
}

export async function saveAdMobConfig(
  config: Omit<AdMobConfig, 'updatedAt'>,
  adminUid: string
): Promise<void> {
  const path = 'appConfig/admob';
  try {
    await setDoc(doc(db, 'appConfig', 'admob'), {
      ...config,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- ADMIN OPERATIONS ---
export async function checkIsAdmin(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  if (email === 'adikaryapadang@gmail.com' && emailVerified === true) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchAdminDashboardData(): Promise<{
  users: UserProfile[];
  posts: JobPost[];
  reports: PostReport[];
  totalCounts: { users: number; posts: number; reports: number };
}> {
  try {
    const [usersSnap, postsSnap, reportsSnap, usersCount, postsCount, reportsCount] =
      await Promise.all([
        getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(100))),
        getCountFromServer(collection(db, 'users')),
        getCountFromServer(collection(db, 'posts')),
        getCountFromServer(collection(db, 'reports')),
      ]);

    return {
      users: usersSnap.docs.map((d) => d.data() as UserProfile),
      posts: postsSnap.docs.map((d) => d.data() as JobPost),
      reports: reportsSnap.docs.map((d) => d.data() as PostReport),
      totalCounts: {
        users: usersCount.data().count,
        posts: postsCount.data().count,
        reports: reportsCount.data().count,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function adminUpdatePostStatus(
  postId: string,
  status: 'active' | 'hidden_admin' | 'expired'
): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminToggleUserStatus(
  userId: string,
  accountStatus: 'active' | 'suspended'
): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      accountStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateReport(
  reportId: string,
  status: ReportStatus,
  adminNote: string
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      adminNote: sanitizeString(adminNote, VALIDATION_LIMITS.ADMIN_NOTE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminGrantAdminAccess(params: {
  uid: string;
  email: string;
  label: string;
}): Promise<void> {
  const path = `admins/${params.uid}`;
  try {
    await setDoc(doc(db, 'admins', params.uid), {
      uid: params.uid,
      email: sanitizeString(params.email, 150),
      label: sanitizeString(params.label, 80),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
