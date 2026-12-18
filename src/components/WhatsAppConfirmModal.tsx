import React, { useEffect, useState } from 'react';
import { ShieldAlert, MessageCircle, Copy, Check } from 'lucide-react';
import type { JobPost } from '../types/loker';
import { fetchPostWhatsappNumber } from '../services/lokerService';
import { buildWhatsAppUrl, formatPhoneForDisplay } from '../utils/phone';

interface Props {
  post: JobPost;
  onClose: () => void;
}

export const WhatsAppConfirmModal: React.FC<Props> = ({ post, onClose }) => {
  const [phone, setPhone] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchPostWhatsappNumber(post.postId)
      .then((num) => {
        if (!active) return;
        if (!num) {
          setError('Nomor WhatsApp pemilik postingan tidak tersedia.');
        } else {
          setPhone(num);
        }
      })
      .catch(() => {
        if (!active) return;
        setError('Nomor WhatsApp tidak dapat dimuat saat ini. Coba muat ulang halaman.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [post.postId]);

  const waUrl = phone ? buildWhatsAppUrl(phone, post.title) : '';

  const handleCopyNumber = async () => {
    if (!phone) return;
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi WhatsApp"
      className="fixed inset-0 z-[60] bg-slate-950/70 flex items-center justify-center p-4"
    >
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
              Anda akan menghubungi <strong>{post.ownerName}</strong> melalui WhatsApp. Jangan pernah mentransfer biaya pendaftaran, administrasi, seragam, atau pelatihan, serta jangan pernah membagikan kode OTP atau data perbankan.
            </p>
          </div>
        </div>

        {phone && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div>
              <span className="text-slate-500">Nomor WhatsApp: </span>
              <strong className="text-slate-900 tabular-nums">
                {formatPhoneForDisplay(phone)}
              </strong>
            </div>
            <button
              type="button"
              onClick={handleCopyNumber}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-100"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Disalin' : 'Salin'}
            </button>
          </div>
        )}

        {error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>

          {waUrl ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setTimeout(onClose, 150)}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              Lanjutkan ke WhatsApp
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold opacity-60 inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              {loading ? 'Memuat Nomor...' : 'Tidak Tersedia'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
