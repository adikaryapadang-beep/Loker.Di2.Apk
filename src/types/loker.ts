import type { Timestamp } from 'firebase/firestore';

export type PostType = 'mencari_karyawan' | 'mencari_pekerjaan';
export type PostStatus = 'active' | 'expired' | 'hidden_admin' | 'deleted';
export type AccountStatus = 'active' | 'suspended';
export type ReportReason =
  | 'lowongan_palsu'
  | 'meminta_uang'
  | 'dugaan_penipuan'
  | 'penyalahgunaan_identitas'
  | 'informasi_menyesatkan'
  | 'konten_melanggar_hukum'
  | 'lainnya';
export type ReportStatus = 'pending' | 'reviewed' | 'action_taken' | 'dismissed';

export const VALIDATION_LIMITS = {
  DISPLAY_NAME_MIN: 2,
  DISPLAY_NAME_MAX: 80,
  TITLE_MIN: 5,
  TITLE_MAX: 120,
  DESCRIPTION_MIN: 10,
  DESCRIPTION_MAX: 3000,
  ADDRESS_MIN: 3,
  ADDRESS_MAX: 250,
  REPORT_DETAILS_MAX: 1000,
  ADMIN_NOTE_MAX: 500,
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  PHONE_ID_REGEX: /^\+628[0-9]{7,13}$/,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  phoneNumber: string;
  photoUrl: string;
  accountStatus: AccountStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface JobPost {
  postId: string;
  ownerId: string;
  ownerName: string;
  ownerPhotoUrl: string;
  type: PostType;
  title: string;
  description: string;
  imageUrl: string;
  address: string;
  hasGps: boolean;
  approxLat: number | null;
  approxLng: number | null;
  status: PostStatus;
  renewCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  expiresAt: Timestamp | null;
}

export interface PostReport {
  reportId: string;
  postId: string;
  postTitle: string;
  postOwnerId: string;
  reporterId: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  adminNote: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AppNotification {
  notifId: string;
  userId: string;
  postId: string;
  postTitle: string;
  type: 'expiring_soon' | 'expired' | 'moderation';
  message: string;
  read: boolean;
  createdAt: Timestamp | null;
}

export interface AdMobConfig {
  appOpenEnabled: boolean;
  appOpenFrequencyMinutes: number;
  nativeAdInterval: number;
  bannerEnabled: boolean;
  testMode: boolean;
  androidAppId: string;
  appOpenUnitId: string;
  nativeUnitId: string;
  bannerUnitId: string;
  updatedAt?: Timestamp | null;
  updatedBy: string;
}

export const DEFAULT_ADMOB_CONFIG: AdMobConfig = {
  appOpenEnabled: true,
  appOpenFrequencyMinutes: 15,
  nativeAdInterval: 4,
  bannerEnabled: true,
  testMode: true,
  // Google Mobile Ads Official Test IDs (untuk pengujian pengembangan)
  androidAppId: 'ca-app-pub-3940256099942544~3347511713',
  appOpenUnitId: 'ca-app-pub-3940256099942544/9257395921',
  nativeUnitId: 'ca-app-pub-3940256099942544/2247696110',
  bannerUnitId: 'ca-app-pub-3940256099942544/6300978111',
  updatedBy: 'system',
};

export interface GeoPointApprox {
  lat: number;
  lng: number;
}
