import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  RefreshCw,
  Edit3,
  Trash2,
  Share2,
  Eye,
  Bell,
  Clock,
  CheckCircle2,
  AlertTriangle,
  MessageCircle,
} from 'lucide-react';
import type { AppNotification, JobPost, UserProfile } from '../types/loker';
import {
  deleteJobPost,
  fetchMyNotifications,
  fetchMyPostsAndSyncLifecycle,
  fetchPostById,
  markNotificationRead,
  renewJobPost90Days,
} from '../services/lokerService';
import { formatDateId, getRemainingDays } from '../utils/dates';
import { getSavedGuestPostIds } from '../utils/guest';

interface Props {
  profile: UserProfile | null;
  onCreatePost: () => void;
  onEditPost: (post: JobPost) => void;
  onViewPost: (post: JobPost) => void;
  onWhatsAppPost: (post: JobPost) => void;
}

export const MyPostsView: React.FC<Props> = ({
  profile,
  onCreatePost,
  onEditPost,
  onViewPost,
  onWhatsAppPost,
}) => {
  const [posts, setPosts] = useState<JobPost[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const isGuest = !profile;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (profile) {
        const [myPosts, myNotifs] = await Promise.all([
          fetchMyPostsAndSyncLifecycle(profile.uid),
          fetchMyNotifications(profile.uid).catch(() => []),
        ]);
        setPosts(myPosts);
        setNotifications(myNotifs);
      } else {
        const guestIds = getSavedGuestPostIds();
        const loaded = await Promise.all(
          guestIds.map((id) => fetchPostById(id).catch(() => null))
        );
        setPosts(
          loaded.filter(
            (p): p is JobPost => p !== null && p.status !== 'deleted'
          )
        );
        setNotifications([]);
      }
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const handleRenew = async (post: JobPost) => {
    setBusyId(post.postId);
    try {
      await renewJobPost90Days(post.postId, post.renewCount);
      showToast('Postingan berhasil diperpanjang gratis selama 90 hari!');
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (postId: string) => {
    setBusyId(postId);
    try {
      await deleteJobPost(postId);
      setConfirmDeleteId(null);
      showToast('Postingan berhasil dihapus.');
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleShare = async (post: JobPost) => {
    const shareUrl = `${window.location.origin}/?post=${encodeURIComponent(post.postId)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: post.title, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(`${post.title}\n${shareUrl}`);
        showToast('Tautan postingan disalin ke papan klip.');
      }
    } catch {
      // User dismissed
    }
  };

  const handleMarkRead = async (notifId: string) => {
    await markNotificationRead(notifId);
    setNotifications((prev) =>
      prev.map((n) => (n.notifId === notifId ? { ...n, read: true } : n))
    );
  };

  const activePosts: JobPost[] = [];
  const expiringSoonPosts: JobPost[] = [];
  const expiredPosts: JobPost[] = [];

  for (const post of posts) {
    const rem = getRemainingDays(post.expiresAt);
    if (post.status === 'expired' || post.status === 'hidden_admin' || rem <= 0) {
      expiredPosts.push(post);
    } else if (rem <= 7) {
      expiringSoonPosts.push(post);
    } else {
      activePosts.push(post);
    }
  }

  const unreadNotifs = notifications.filter((n) => !n.read);

  const renderPostGroup = (
    title: string,
    subtitle: string,
    items: JobPost[],
    variant: 'active' | 'soon' | 'expired'
  ) => (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {title} ({items.length})
          </h2>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center text-xs text-slate-500">
          Belum ada postingan pada kelompok ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {items.map((post) => {
            const rem = Math.max(0, getRemainingDays(post.expiresAt));
            const isHiddenAdmin = post.status === 'hidden_admin';

            return (
              <div
                key={post.postId}
                className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-blue-700">
                      {post.type === 'mencari_karyawan' ? 'Mencari Karyawan' : 'Mencari Pekerjaan'}
                    </span>
                    <span
                      className={`font-semibold tabular-nums ${
                        variant === 'expired'
                          ? 'text-red-700'
                          : variant === 'soon'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {isHiddenAdmin
                        ? 'Disembunyikan Admin'
                        : variant === 'expired'
                        ? 'Kedaluwarsa'
                        : `Sisa ${rem} hari`}
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-slate-900 line-clamp-2">
                    {post.title}
                  </h3>

                  <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Berlaku s/d {formatDateId(post.expiresAt)}</span>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100">
                  {!isGuest && (variant === 'soon' || (variant === 'expired' && !isHiddenAdmin)) && (
                    <button
                      type="button"
                      disabled={busyId === post.postId}
                      onClick={() => handleRenew(post)}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 disabled:opacity-60 flex items-center justify-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {variant === 'expired'
                        ? 'AKTIFKAN KEMBALI (90 HARI GRATIS)'
                        : 'PERPANJANG 90 HARI (GRATIS)'}
                    </button>
                  )}

                  {confirmDeleteId === post.postId ? (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-red-900">Hapus permanen?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-700"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={busyId === post.postId}
                          onClick={() => handleDelete(post.postId)}
                          className="px-3 py-1.5 rounded-lg bg-red-600 font-semibold text-white"
                        >
                          Ya, Hapus
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onWhatsAppPost(post)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={() => onViewPost(post)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Lihat
                      </button>
                      {!isGuest && !isHiddenAdmin && (
                        <button
                          type="button"
                          onClick={() => onEditPost(post)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleShare(post)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        Bagikan
                      </button>
                      {!isGuest && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(post.postId)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 inline-flex items-center gap-1 ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Postingan Saya</h1>
          <p className="text-xs sm:text-sm text-slate-600">
            {isGuest
              ? 'Daftar postingan yang Anda buat dari perangkat ini tanpa akun.'
              : 'Kelola postingan aktif, perpanjangan gratis 90 hari, dan arsip kedaluwarsa.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCreatePost}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Buat Postingan
        </button>
      </div>

      {isGuest && (
        <div className="rounded-xl bg-blue-50 border border-blue-100 p-3.5 text-xs text-blue-900">
          Anda sedang menggunakan mode tanpa akun. Anda dapat membuat dan melihat postingan kapan saja secara gratis. Jika ingin mengedit, menghapus, atau memperpanjang postingan lintas perangkat, Anda dapat memverifikasi nomor HP secara opsional di menu Profil.
        </div>
      )}

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {unreadNotifs.length > 0 && (
        <section className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
            <Bell className="w-4 h-4 text-amber-700" />
            Pemberitahuan Masa Berlaku ({unreadNotifs.length})
          </div>
          <div className="space-y-2">
            {unreadNotifs.map((n) => (
              <div
                key={n.notifId}
                className="bg-white border border-amber-200 rounded-xl p-3 flex items-start justify-between gap-3 text-xs"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-slate-800 leading-relaxed">{n.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleMarkRead(n.notifId)}
                  className="text-blue-700 font-semibold whitespace-nowrap shrink-0 hover:underline"
                >
                  Tandai Dibaca
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {renderPostGroup(
            '1. Segera Kedaluwarsa (≤ 7 Hari)',
            'Perpanjang gratis 90 hari sebelum otomatis disembunyikan dari publik.',
            expiringSoonPosts,
            'soon'
          )}
          {renderPostGroup(
            '2. Postingan Aktif',
            'Tampil di halaman pencarian publik.',
            activePosts,
            'active'
          )}
          {renderPostGroup(
            '3. Postingan Kedaluwarsa & Arsip',
            'Disembunyikan dari publik namun tetap tersimpan.',
            expiredPosts,
            'expired'
          )}
        </div>
      )}
    </div>
  );
};
