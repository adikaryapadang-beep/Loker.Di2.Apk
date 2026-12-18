import React, { useCallback, useEffect, useState } from 'react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import {
  Shield,
  ArrowLeft,
  Users,
  FileText,
  Flag,
  Megaphone,
  EyeOff,
  Eye,
  Trash2,
  Ban,
  CheckCircle2,
  Lock,
  Save,
  UserPlus,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import {
  adminGrantAdminAccess,
  adminToggleUserStatus,
  adminUpdatePostStatus,
  adminUpdateReport,
  deleteJobPost,
  fetchAdminDashboardData,
  saveAdMobConfig,
} from '../services/lokerService';
import type {
  AdMobConfig,
  JobPost,
  PostReport,
  ReportStatus,
  UserProfile,
} from '../types/loker';
import { formatDateId, getRemainingDays, isPostActuallyExpired } from '../utils/dates';

interface Props {
  adConfig: AdMobConfig;
  onAdConfigSaved: (cfg: AdMobConfig) => void;
  onBack: () => void;
}

export const AdminDashboardView: React.FC<Props> = ({
  adConfig,
  onAdConfigSaved,
  onBack,
}) => {
  const { firebaseUser, isAdmin, refreshProfile, logout } = useAuth();
  const [tab, setTab] = useState<'stats' | 'reports' | 'posts' | 'users' | 'admob'>('stats');
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<JobPost[]>([]);
  const [reports, setReports] = useState<PostReport[]>([]);
  const [counts, setCounts] = useState({ users: 0, posts: 0, reports: 0 });
  const [authError, setAuthError] = useState('');
  const [toast, setToast] = useState('');

  const [adForm, setAdForm] = useState<AdMobConfig>(adConfig);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    setAdForm(adConfig);
  }, [adConfig]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const data = await fetchAdminDashboardData();
      setUsers(data.users);
      setPosts(data.posts);
      setReports(data.reports);
      setCounts(data.totalCounts);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleAdminGoogleLogin = async () => {
    setAuthError('');
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      await refreshProfile();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Gagal masuk ke akun pengelola.'
      );
    }
  };

  if (!firebaseUser || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto py-8 space-y-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Aplikasi
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Dashboard Admin Terlindungi</h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Halaman ini hanya dapat diakses oleh pengelola berwenang yang terdaftar pada Firebase Security Rules dan koleksi <code className="font-mono text-xs">/admins</code>. Pengguna biasa tidak dapat mengubah hak akses admin.
          </p>

          {firebaseUser && !isAdmin && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-800 space-y-2">
              <p className="font-bold">Akses Ditolak</p>
              <p>
                Akun saat ini (<span className="font-mono">{firebaseUser.phoneNumber || firebaseUser.email || firebaseUser.uid}</span>) tidak memiliki izin administrator.
              </p>
              <button
                type="button"
                onClick={logout}
                className="text-red-900 font-bold underline"
              >
                Keluar dan masuk dengan akun pengelola
              </button>
            </div>
          )}

          {authError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
              {authError}
            </p>
          )}

          <button
            type="button"
            onClick={handleAdminGoogleLogin}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
          >
            <Shield className="w-4 h-4" />
            Masuk sebagai Pengelola (Admin)
          </button>
        </div>
      </div>
    );
  }

  const activePostCount = posts.filter(
    (p) => p.status === 'active' && !isPostActuallyExpired(p.expiresAt)
  ).length;
  const expiredPostCount = posts.filter(
    (p) => p.status === 'expired' || isPostActuallyExpired(p.expiresAt)
  ).length;
  const hiddenPostCount = posts.filter((p) => p.status === 'hidden_admin').length;
  const pendingReportsCount = reports.filter((r) => r.status === 'pending').length;

  const handleHidePost = async (postId: string, currentStatus: JobPost['status']) => {
    const next = currentStatus === 'hidden_admin' ? 'active' : 'hidden_admin';
    await adminUpdatePostStatus(postId, next);
    showToast(next === 'hidden_admin' ? 'Postingan disembunyikan.' : 'Postingan ditampilkan kembali.');
    await loadAdminData();
  };

  const handleDeletePost = async (postId: string) => {
    await deleteJobPost(postId);
    showToast('Postingan dihapus permanen.');
    await loadAdminData();
  };

  const handleToggleUser = async (u: UserProfile) => {
    const next = u.accountStatus === 'active' ? 'suspended' : 'active';
    await adminToggleUserStatus(u.uid, next);
    showToast(next === 'suspended' ? 'Akun ditangguhkan.' : 'Akun diaktifkan kembali.');
    await loadAdminData();
  };

  const handleUpdateReport = async (rep: PostReport, status: ReportStatus) => {
    const note = noteDrafts[rep.reportId] ?? rep.adminNote;
    await adminUpdateReport(rep.reportId, status, note);
    showToast('Status laporan diperbarui.');
    await loadAdminData();
  };

  const handleSaveAdMob = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveAdMobConfig(adForm, firebaseUser.uid);
    onAdConfigSaved(adForm);
    showToast('Pengaturan AdMob berhasil disimpan.');
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminUid.trim()) return;
    await adminGrantAdminAccess({
      uid: newAdminUid.trim(),
      email: newAdminEmail.trim(),
      label: newAdminLabel.trim() || 'Moderator',
    });
    setNewAdminUid('');
    setNewAdminEmail('');
    setNewAdminLabel('');
    showToast('Akses admin ditambahkan.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">Dashboard Admin LOKER.DI</h1>
            <p className="text-xs text-slate-500">Moderasi konten, laporan, pengguna, dan Google AdMob</p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadAdminData}
          className="min-h-[40px] px-3.5 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
        >
          Muat Ulang Data
        </button>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'stats', label: 'Statistik', icon: Shield },
          { id: 'reports', label: `Laporan (${pendingReportsCount})`, icon: Flag },
          { id: 'posts', label: `Postingan (${posts.length})`, icon: FileText },
          { id: 'users', label: `Pengguna (${users.length})`, icon: Users },
          { id: 'admob', label: 'Iklan AdMob', icon: Megaphone },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {loading && (
        <p className="text-xs text-slate-500">Memuat data administrasi...</p>
      )}

      {tab === 'stats' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              { label: 'Total Pengguna', val: counts.users },
              { label: 'Postingan Aktif', val: activePostCount },
              { label: 'Kedaluwarsa', val: expiredPostCount },
              { label: 'Disembunyikan Admin', val: hiddenPostCount },
              { label: 'Laporan Menunggu', val: pendingReportsCount },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
                <p className="text-xs text-slate-500">{kpi.label}</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">{kpi.val}</p>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAdmin} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <UserPlus className="w-4 h-4 text-blue-700" />
              Tambah Admin Berwenang
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={newAdminUid}
                onChange={(e) => setNewAdminUid(e.target.value)}
                placeholder="Firebase User UID"
                className="min-h-[42px] px-3 rounded-xl border border-slate-200 text-xs font-mono"
              />
              <input
                type="email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="Email (opsional)"
                className="min-h-[42px] px-3 rounded-xl border border-slate-200 text-xs"
              />
              <input
                type="text"
                value={newAdminLabel}
                onChange={(e) => setNewAdminLabel(e.target.value)}
                placeholder="Label (mis. Moderator)"
                className="min-h-[42px] px-3 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
            >
              Simpan Admin
            </button>
          </form>
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500">
              Belum ada laporan dari pengguna.
            </div>
          ) : (
            reports.map((rep) => (
              <div key={rep.reportId} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900">{rep.postTitle}</span>
                  <span className="font-mono text-slate-500">
                    Status: {rep.status} · {formatDateId(rep.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-red-800 font-semibold">
                  Alasan: {rep.reason.replace(/_/g, ' ')}
                </p>
                {rep.details && (
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-xl p-2.5">
                    {rep.details}
                  </p>
                )}
                <input
                  type="text"
                  value={noteDrafts[rep.reportId] ?? rep.adminNote}
                  onChange={(e) =>
                    setNoteDrafts((prev) => ({ ...prev, [rep.reportId]: e.target.value }))
                  }
                  placeholder="Catatan pemeriksaan admin..."
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateReport(rep, 'reviewed')}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    Tandai Diperiksa
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminUpdatePostStatus(rep.postId, 'hidden_admin');
                      await handleUpdateReport(rep, 'action_taken');
                    }}
                    className="min-h-[38px] px-3 rounded-lg bg-red-600 text-white text-xs font-semibold"
                  >
                    Sembunyikan Postingan & Selesaikan
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateReport(rep, 'dismissed')}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
                  >
                    Abaikan Laporan
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'posts' && (
        <div className="space-y-3">
          {posts.map((p) => (
            <div
              key={p.postId}
              className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">{p.title}</p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {p.ownerName} · Status: <strong>{p.status}</strong> · Sisa {Math.max(0, getRemainingDays(p.expiresAt))} hari
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleHidePost(p.postId, p.status)}
                  className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                >
                  {p.status === 'hidden_admin' ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      Tampilkan
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      Sembunyikan
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeletePost(p.postId)}
                  className="min-h-[38px] px-3 rounded-xl border border-red-200 text-xs font-semibold text-red-700 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-3">
          {users.map((u) => (
            <div
              key={u.uid}
              className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">{u.displayName}</p>
                <p className="text-xs text-slate-500 font-mono truncate">
                  {u.phoneNumber || '-'} · Status: {u.accountStatus}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleUser(u)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                  u.accountStatus === 'active'
                    ? 'border border-red-200 text-red-700 hover:bg-red-50'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
              >
                <Ban className="w-3.5 h-3.5" />
                {u.accountStatus === 'active' ? 'Tangguhkan Akun' : 'Aktifkan Akun'}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'admob' && (
        <form onSubmit={handleSaveAdMob} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Pengaturan Penempatan Iklan Google AdMob</h2>
          <p className="text-xs text-slate-600">
            Gunakan Mode Uji (Test IDs resmi Google) selama pengembangan. Ganti dengan App ID dan Unit ID produksi dari akun Google AdMob Anda sebelum publikasi ke Play Store.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200">
              <input
                type="checkbox"
                checked={adForm.testMode}
                onChange={(e) => setAdForm({ ...adForm, testMode: e.target.checked })}
                className="accent-blue-700"
              />
              <span className="font-semibold text-slate-800">Aktifkan Mode Uji (Test Ads)</span>
            </label>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200">
              <input
                type="checkbox"
                checked={adForm.appOpenEnabled}
                onChange={(e) => setAdForm({ ...adForm, appOpenEnabled: e.target.checked })}
                className="accent-blue-700"
              />
              <span className="font-semibold text-slate-800">Aktifkan App Open Ads</span>
            </label>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200">
              <input
                type="checkbox"
                checked={adForm.bannerEnabled}
                onChange={(e) => setAdForm({ ...adForm, bannerEnabled: e.target.checked })}
                className="accent-blue-700"
              />
              <span className="font-semibold text-slate-800">Aktifkan Banner Ads</span>
            </label>

            <div className="p-3 rounded-xl border border-slate-200 space-y-1">
              <span className="font-semibold text-slate-800">Jeda Native Ads (per N postingan)</span>
              <input
                type="number"
                min={2}
                max={20}
                value={adForm.nativeAdInterval}
                onChange={(e) =>
                  setAdForm({ ...adForm, nativeAdInterval: Math.max(2, Number(e.target.value)) })
                }
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 tabular-nums"
              />
            </div>

            <div className="p-3 rounded-xl border border-slate-200 space-y-1">
              <span className="font-semibold text-slate-800">Frekuensi App Open (menit)</span>
              <input
                type="number"
                min={1}
                max={1440}
                value={adForm.appOpenFrequencyMinutes}
                onChange={(e) =>
                  setAdForm({
                    ...adForm,
                    appOpenFrequencyMinutes: Math.max(1, Number(e.target.value)),
                  })
                }
                className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Android App ID</label>
              <input
                type="text"
                value={adForm.androidAppId}
                onChange={(e) => setAdForm({ ...adForm, androidAppId: e.target.value })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">App Open Unit ID</label>
              <input
                type="text"
                value={adForm.appOpenUnitId}
                onChange={(e) => setAdForm({ ...adForm, appOpenUnitId: e.target.value })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Native Unit ID</label>
              <input
                type="text"
                value={adForm.nativeUnitId}
                onChange={(e) => setAdForm({ ...adForm, nativeUnitId: e.target.value })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Banner Unit ID</label>
              <input
                type="text"
                value={adForm.bannerUnitId}
                onChange={(e) => setAdForm({ ...adForm, bannerUnitId: e.target.value })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-700 text-white text-xs font-bold hover:bg-blue-800 inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            Simpan Konfigurasi AdMob
          </button>
        </form>
      )}
    </div>
  );
};
