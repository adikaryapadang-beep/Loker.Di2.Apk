import React, { useState } from 'react';
import {
  X,
  MapPin,
  Calendar,
  Clock,
  MessageCircle,
  Flag,
  Share2,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { GeoPointApprox, JobPost, ReportReason } from '../types/loker';
import { formatDateId, getRemainingDays } from '../utils/dates';
import { calculateDistanceKm, formatApproxDistance } from '../utils/geo';
import { buildWhatsAppUrl } from '../utils/phone';
import { fetchPostWhatsappNumber, submitPostReport } from '../services/lokerService';
import { FraudWarningBanner } from './FraudWarningBanner';
import { REPORT_REASON_OPTIONS } from '../constants/legal';
import { useAuth } from '../contexts/AuthContext';

interface Props {
  post: JobPost;
  userLocation: GeoPointApprox | null;
  onClose: () => void;
  onRequireAuth: () => void;
}

export const PostDetailModal: React.FC<Props> = ({
  post,
  userLocation,
  onClose,
  onRequireAuth,
}) => {
  const { firebaseUser } = useAuth();
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waLoading, setWaLoading] = useState(false);
  const [waError, setWaError] = useState('');

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>('meminta_uang');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);
  const [reportError, setReportError] = useState('');
  const [shareFeedback, setShareFeedback] = useState('');

  const isHiring = post.type === 'mencari_karyawan';
  const remainingDays = getRemainingDays(post.expiresAt);
  const approxDistance =
    userLocation && post.hasGps && post.approxLat !== null && post.approxLng !== null
      ? formatApproxDistance(
          calculateDistanceKm(userLocation, {
            lat: post.approxLat,
            lng: post.approxLng,
          })
        )
      : null;

  const handleProceedWhatsApp = async () => {
    setWaLoading(true);
    setWaError('');
    try {
      const phone = await fetchPostWhatsappNumber(post.postId);
      if (!phone) {
        setWaError('Nomor WhatsApp pemilik postingan tidak tersedia.');
        setWaLoading(false);
        return;
      }
      const waUrl = buildWhatsAppUrl(phone, post.title);
      setWaModalOpen(false);
      // Open cleanly in a new tab via anchor link pattern (no window.alert/window.open popup blocker issues)
      const anchor = document.createElement('a');
      anchor.href = waUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (err) {
      setWaError(err instanceof Error ? err.message : 'Gagal mengambil kontak WhatsApp.');
    } finally {
      setWaLoading(false);
    }
  };

  const handleShare = async () => {
    const shareText = `${post.title} — ${post.ownerName} di LOKER.DI`;
    const shareUrl = `${window.location.origin}/?post=${encodeURIComponent(post.postId)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: post.title, text: shareText, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
        setShareFeedback('Tautan disalin');
        setTimeout(() => setShareFeedback(''), 2500);
      }
    } catch {
      // Cancelled by user
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onRequireAuth();
      return;
    }
    setReportSubmitting(true);
    setReportError('');
    try {
      await submitPostReport({
        postId: post.postId,
        postTitle: post.title,
        postOwnerId: post.ownerId,
        reporterId: firebaseUser.uid,
        reason: reportReason,
        details: reportDetails,
      });
      setReportSuccess(true);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Gagal mengirim laporan.');
    } finally {
      setReportSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Detail Postingan"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
        <header className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
          <span className={`text-xs font-bold ${isHiring ? 'text-blue-700' : 'text-orange-700'}`}>
            {isHiring ? 'Mencari Karyawan' : 'Mencari Pekerjaan'}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 inline-flex items-center gap-1.5"
            >
              <Share2 className="w-4 h-4" />
              {shareFeedback || 'Bagikan'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {post.imageUrl && (
            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src={post.imageUrl}
                alt={post.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-80 object-cover"
              />
            </div>
          )}

          <div className="space-y-3">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
              {post.title}
            </h1>

            <div className="flex items-center gap-3 pt-1">
              {post.ownerPhotoUrl ? (
                <img
                  src={post.ownerPhotoUrl}
                  alt={post.ownerName}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-slate-200"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-sm font-bold text-blue-800">
                  {post.ownerName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <p className="text-sm font-bold text-slate-900">{post.ownerName}</p>
                <p className="text-xs text-slate-500">Pemilik Postingan</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Dipublikasikan: <strong>{formatDateId(post.createdAt)}</strong></span>
            </div>
            <div className="flex items-center gap-2 tabular-nums">
              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
              <span>
                Berlaku s/d: <strong>{formatDateId(post.expiresAt)}</strong> ({Math.max(0, remainingDays)} hari)
              </span>
            </div>
            {(post.address || approxDistance) && (
              <div className="sm:col-span-2 flex items-center gap-2 pt-1 border-t border-slate-200/70">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                <span>
                  {post.address || 'Lokasi perkiraan aktif'}
                  {approxDistance ? ` · ${approxDistance}` : ''}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h2 className="text-sm font-bold text-slate-900">Deskripsi Lengkap</h2>
            <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-line">
              {post.description}
            </p>
          </div>

          {/* Fraud Warning #2: On Detail Postingan */}
          <FraudWarningBanner compact />

          {/* Report button */}
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (!firebaseUser) {
                  onRequireAuth();
                } else {
                  setReportOpen(true);
                }
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 inline-flex items-center gap-1.5"
            >
              <Flag className="w-3.5 h-3.5" />
              Laporkan Postingan
            </button>
          </div>
        </div>

        <footer className="px-5 py-3.5 border-t border-slate-100 bg-white shrink-0">
          <button
            type="button"
            onClick={() => setWaModalOpen(true)}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-5 h-5" />
            Hubungi via WhatsApp
          </button>
        </footer>
      </div>

      {/* WhatsApp Security Warning Dialog (Bagian 10 & 15 #3) */}
      {waModalOpen && (
        <div className="fixed inset-0 z-[60] bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full rounded-2xl border border-slate-200 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Peringatan Keamanan Sebelum Menghubungi
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Jangan pernah mentransfer uang pendaftaran, administrasi, seragam, atau pelatihan, serta jangan pernah membagikan kode OTP atau data perbankan kepada siapa pun.
                </p>
              </div>
            </div>

            {waError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">
                {waError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={waLoading}
                onClick={() => setWaModalOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={waLoading}
                onClick={handleProceedWhatsApp}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-60"
              >
                {waLoading ? 'Membuka WhatsApp...' : 'Lanjutkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal (Bagian 16) */}
      {reportOpen && (
        <div className="fixed inset-0 z-[60] bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full rounded-2xl border border-slate-200 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Laporkan Postingan</h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {reportSuccess ? (
              <div className="space-y-4 text-center py-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-900">
                  Laporan Berhasil Dikirim
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Terima kasih. Tim moderator admin akan memeriksa laporan Anda sebelum mengambil tindakan sesuai aturan.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setReportSuccess(false);
                    setReportOpen(false);
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-blue-700 text-white text-sm font-semibold"
                >
                  Tutup
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitReport} className="space-y-3.5">
                <p className="text-xs text-slate-600">
                  Pilih alasan laporan untuk postingan <strong>{post.title}</strong>:
                </p>

                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {REPORT_REASON_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer text-xs font-medium ${
                        reportReason === opt.value
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="reportReason"
                        value={opt.value}
                        checked={reportReason === opt.value}
                        onChange={() => setReportReason(opt.value)}
                        className="accent-blue-700"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>

                <div className="space-y-1">
                  <label htmlFor="report-details" className="block text-xs font-semibold text-slate-800">
                    Keterangan Tambahan (Opsional)
                  </label>
                  <textarea
                    id="report-details"
                    rows={3}
                    maxLength={1000}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Jelaskan kronologi atau bukti singkat agar mudah diperiksa admin..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                {reportError && (
                  <div className="text-xs text-red-700 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{reportError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setReportOpen(false)}
                    className="min-h-[42px] px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={reportSubmitting}
                    className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60"
                  >
                    {reportSubmitting ? 'Mengirim...' : 'Kirim Laporan'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
