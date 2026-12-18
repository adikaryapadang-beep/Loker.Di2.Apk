import React, { useRef, useState } from 'react';
import {
  Edit3,
  FileText,
  LogOut,
  Trash2,
  ShieldCheck,
  HelpCircle,
  Lock,
  Camera,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { updateUserProfile } from '../services/lokerService';
import { uploadProfilePhoto } from '../utils/image';
import { formatPhoneForDisplay } from '../utils/phone';
import { FraudWarningBanner } from './FraudWarningBanner';
import { PRIVACY_POLICY, TERMS_AND_CONDITIONS } from '../constants/legal';
import { PhoneAuthView } from './PhoneAuthView';

interface Props {
  onGoToMyPosts: () => void;
  onOpenAdmin: () => void;
}

export const ProfileView: React.FC<Props> = ({ onGoToMyPosts, onOpenAdmin }) => {
  const { firebaseUser, profile, isAdmin, refreshProfile, logout, deleteCurrentAccount } =
    useAuth();

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [legalModal, setLegalModal] = useState<'help' | 'terms' | 'privacy' | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const photoInputRef = useRef<HTMLInputElement>(null);

  const startEdit = () => {
    if (!profile) return;
    setEditName(profile.displayName);
    setEditPhotoUrl(profile.photoUrl);
    setErrorMsg('');
    setEditing(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const url = await uploadProfilePhoto(profile.uid, file);
      setEditPhotoUrl(url);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Gagal mengunggah foto profil: ${err.message}`
          : 'Gagal mengunggah foto profil.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setErrorMsg('');
    try {
      await updateUserProfile(profile.uid, {
        displayName: editName,
        photoUrl: editPhotoUrl,
      });
      await refreshProfile();
      setEditing(false);
      setStatusMsg('Profil berhasil diperbarui.');
      setTimeout(() => setStatusMsg(''), 3000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await deleteCurrentAccount();
      setConfirmDeleteOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus akun.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Profil & Pengaturan</h1>
        <p className="text-xs sm:text-sm text-slate-600">
          Kelola akun, keamanan, syarat penggunaan, dan akses pengelola.
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{statusMsg}</span>
        </div>
      )}

      {!firebaseUser || (firebaseUser.phoneNumber && !profile) ? (
        <div className="space-y-5">
          <PhoneAuthView onSuccess={() => {}} />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Profile Summary Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-4">
              {profile?.photoUrl ? (
                <img
                  src={profile.photoUrl}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-xl font-bold text-blue-800 shrink-0">
                  {(profile?.displayName || firebaseUser.email || 'U').slice(0, 1).toUpperCase()}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-slate-900 truncate">
                  {profile?.displayName || firebaseUser.displayName || 'Pengguna LOKER.DI'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 tabular-nums">
                  {profile?.phoneNumber
                    ? formatPhoneForDisplay(profile.phoneNumber)
                    : firebaseUser.email || '-'}
                </p>
                {profile?.accountStatus === 'suspended' && (
                  <p className="text-xs font-bold text-red-700 mt-1">
                    Status: Akun Ditangguhkan
                  </p>
                )}
              </div>
            </div>

            {editing ? (
              <form onSubmit={handleSaveProfile} className="space-y-3 pt-3 border-t border-slate-100">
                <div className="flex items-center gap-3">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => photoInputRef.current?.click()}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                  >
                    <Camera className="w-4 h-4 text-blue-700" />
                    Ganti Foto Profil
                  </button>
                  {editPhotoUrl && (
                    <button
                      type="button"
                      onClick={() => setEditPhotoUrl('')}
                      className="text-xs font-semibold text-red-700 hover:underline"
                    >
                      Hapus Foto
                    </button>
                  )}
                </div>

                <div className="space-y-1">
                  <label htmlFor="edit-profile-name" className="block text-xs font-semibold text-slate-700">
                    Nama Pengguna / Usaha
                  </label>
                  <input
                    id="edit-profile-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                {errorMsg && (
                  <div className="text-xs text-red-700 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="min-h-[40px] px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[40px] px-4 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-60"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Profil'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                {profile && (
                  <button
                    type="button"
                    onClick={startEdit}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center justify-center gap-1.5"
                  >
                    <Edit3 className="w-4 h-4 text-blue-700" />
                    Edit Profil
                  </button>
                )}
                <button
                  type="button"
                  onClick={onGoToMyPosts}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center justify-center gap-1.5"
                >
                  <FileText className="w-4 h-4 text-orange-600" />
                  Postingan Saya
                </button>
              </div>
            )}
          </div>

          {/* Account Actions */}
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
            <button
              type="button"
              onClick={logout}
              className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
            >
              <span className="flex items-center gap-3 text-sm font-semibold text-slate-800">
                <LogOut className="w-4 h-4 text-slate-500" />
                Keluar dari Akun
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between text-left hover:bg-red-50/50 transition-colors"
            >
              <span className="flex items-center gap-3 text-sm font-semibold text-red-700">
                <Trash2 className="w-4 h-4 text-red-600" />
                Hapus Akun Permanen
              </span>
              <ChevronRight className="w-4 h-4 text-red-400" />
            </button>
          </div>
        </div>
      )}

      {/* Help, Safety, Terms, Privacy, Admin */}
      <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
        <button
          type="button"
          onClick={() => setLegalModal('help')}
          className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50"
        >
          <span className="flex items-center gap-3 text-sm font-semibold text-slate-800">
            <HelpCircle className="w-4 h-4 text-amber-600" />
            Bantuan & Peringatan Keamanan
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => setLegalModal('terms')}
          className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50"
        >
          <span className="flex items-center gap-3 text-sm font-semibold text-slate-800">
            <FileText className="w-4 h-4 text-blue-700" />
            Syarat dan Ketentuan
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => setLegalModal('privacy')}
          className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50"
        >
          <span className="flex items-center gap-3 text-sm font-semibold text-slate-800">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            Kebijakan Privasi
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={onOpenAdmin}
          className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50"
        >
          <span className="flex items-center gap-3 text-sm font-semibold text-slate-800">
            <Lock className="w-4 h-4 text-slate-700" />
            {isAdmin ? 'Dashboard Admin (Terverifikasi)' : 'Portal Pengelola / Admin'}
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>
      </div>

      {/* Delete Account Confirmation Modal */}
      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full rounded-2xl border border-slate-200 p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Hapus Akun Secara Permanen?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Seluruh profil dan postingan milik Anda akan dihapus dari database LOKER.DI dan tidak dapat dikembalikan.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteAccount}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus Akun Saya'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Legal / Help Modals */}
      {legalModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white w-full sm:max-w-xl max-h-[88vh] rounded-t-3xl sm:rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
            <header className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {legalModal === 'help'
                  ? 'Bantuan & Keamanan'
                  : legalModal === 'terms'
                  ? 'Syarat dan Ketentuan LOKER.DI'
                  : 'Kebijakan Privasi LOKER.DI'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {legalModal === 'help' && (
                <>
                  {/* Fraud Warning #4: Help & Safety Page */}
                  <FraudWarningBanner />
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs text-slate-700 leading-relaxed">
                    <p className="font-bold text-slate-900">Cara Kerja LOKER.DI</p>
                    <p>
                      LOKER.DI gratis 100% tanpa wajib mendaftar akun—siapa pun dapat langsung mencari pekerjaan, menghubungi via WhatsApp, maupun mempublikasikan lowongan atau penawaran kerja. Akun OTP opsional tersedia bagi yang ingin mengelola atau memperpanjang postingan lintas perangkat.
                    </p>
                  </div>
                </>
              )}

              {legalModal === 'terms' &&
                TERMS_AND_CONDITIONS.map((sec) => (
                  <div key={sec.title} className="space-y-1">
                    <h4 className="text-sm font-bold text-slate-900">{sec.title}</h4>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{sec.body}</p>
                  </div>
                ))}

              {legalModal === 'privacy' &&
                PRIVACY_POLICY.map((sec) => (
                  <div key={sec.title} className="space-y-1">
                    <h4 className="text-sm font-bold text-slate-900">{sec.title}</h4>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{sec.body}</p>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
