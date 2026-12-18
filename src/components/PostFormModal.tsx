import React, { useState, useRef } from 'react';
import {
  X,
  ImagePlus,
  Trash2,
  MapPin,
  Navigation,
  Eye,
  Send,
  Briefcase,
  UserSearch,
  AlertCircle,
  CheckCircle2,
  User,
  Phone,
} from 'lucide-react';
import type { JobPost, PostType, UserProfile } from '../types/loker';
import { VALIDATION_LIMITS } from '../types/loker';
import { createJobPost, updateJobPost } from '../services/lokerService';
import { uploadPostImage } from '../utils/image';
import { requestApproximateLocation } from '../utils/geo';
import { isValidIndonesianPhone, normalizeIndonesianPhone } from '../utils/phone';
import {
  addSavedGuestPostId,
  getOrCreateGuestOwnerId,
  getSavedGuestInfo,
  saveGuestInfo,
} from '../utils/guest';

interface Props {
  profile: UserProfile | null;
  editingPost?: JobPost | null;
  onClose: () => void;
  onSaved: () => void;
}

export const PostFormModal: React.FC<Props> = ({
  profile,
  editingPost,
  onClose,
  onSaved,
}) => {
  const savedGuest = getSavedGuestInfo();

  const [guestName, setGuestName] = useState(
    profile?.displayName || editingPost?.ownerName || savedGuest.displayName
  );
  const [guestPhone, setGuestPhone] = useState(
    profile?.phoneNumber || savedGuest.whatsappNumber
  );

  const [type, setType] = useState<PostType>(editingPost?.type || 'mencari_karyawan');
  const [title, setTitle] = useState(editingPost?.title || '');
  const [description, setDescription] = useState(editingPost?.description || '');
  const [address, setAddress] = useState(editingPost?.address || '');
  const [hasGps, setHasGps] = useState(editingPost?.hasGps || false);
  const [approxLat, setApproxLat] = useState<number | null>(editingPost?.approxLat ?? null);
  const [approxLng, setApproxLng] = useState<number | null>(editingPost?.approxLng ?? null);

  const [existingImageUrl, setExistingImageUrl] = useState(editingPost?.imageUrl || '');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');

  const [step, setStep] = useState<'edit' | 'preview'>('edit');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const activePreviewImage = previewDataUrl || existingImageUrl;
  const isGuest = !profile;

  const resolvedOwnerName = profile ? profile.displayName : guestName.trim();
  const resolvedPhone = profile
    ? profile.phoneNumber
    : normalizeIndonesianPhone(guestPhone);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Pilih file gambar JPG, PNG, atau WebP.');
      return;
    }

    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreviewDataUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setSelectedFile(null);
    setPreviewDataUrl('');
    setExistingImageUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleToggleGps = async () => {
    if (hasGps) {
      setHasGps(false);
      setApproxLat(null);
      setApproxLng(null);
      return;
    }
    setGpsLoading(true);
    setErrorMsg('');
    try {
      const coords = await requestApproximateLocation();
      setHasGps(true);
      setApproxLat(coords.lat);
      setApproxLng(coords.lng);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengakses lokasi.');
    } finally {
      setGpsLoading(false);
    }
  };

  const validateBeforePreview = (): boolean => {
    setErrorMsg('');
    if (isGuest) {
      if (guestName.trim().length < VALIDATION_LIMITS.DISPLAY_NAME_MIN) {
        setErrorMsg('Masukkan Nama Anda atau Nama Usaha (minimal 2 karakter).');
        return false;
      }
      if (!isValidIndonesianPhone(resolvedPhone)) {
        setErrorMsg(
          'Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890 atau +6281234567890).'
        );
        return false;
      }
    }
    if (title.trim().length < VALIDATION_LIMITS.TITLE_MIN) {
      setErrorMsg('Judul postingan minimal 5 karakter.');
      return false;
    }
    if (description.trim().length < VALIDATION_LIMITS.DESCRIPTION_MIN) {
      setErrorMsg('Deskripsi postingan minimal 10 karakter.');
      return false;
    }
    if (address.trim().length < VALIDATION_LIMITS.ADDRESS_MIN) {
      setErrorMsg('Lokasi kerja wajib diisi (minimal 3 karakter).');
      return false;
    }
    if (!hasGps || approxLat === null || approxLng === null) {
      setErrorMsg('Tombol Lokasi Kerja GPS wajib diisi terlebih dahulu.');
      return false;
    }
    return true;
  };

  const handleOpenPreview = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateBeforePreview()) {
      setStep('preview');
    }
  };

  const handlePublish = async () => {
    if (!validateBeforePreview()) return;
    if (profile && profile.accountStatus === 'suspended') {
      setErrorMsg(
        'Akun Anda sedang ditangguhkan sehingga tidak dapat membuat atau mengubah postingan.'
      );
      return;
    }
    if (!isValidIndonesianPhone(resolvedPhone)) {
      setErrorMsg('Nomor WhatsApp Indonesia (+62) tidak valid.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const ownerId = profile ? profile.uid : getOrCreateGuestOwnerId();
      const targetPostId =
        editingPost?.postId ||
        `post_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      let finalImageUrl = existingImageUrl;

      if (selectedFile) {
        try {
          finalImageUrl = await uploadPostImage(ownerId, targetPostId, selectedFile);
        } catch (uploadErr) {
          throw new Error(
            uploadErr instanceof Error
              ? `Gagal mengunggah foto ke Firebase Storage: ${uploadErr.message}. Anda tetap dapat menghapus foto dan langsung mempublikasikan postingan.`
              : 'Gagal mengunggah foto ke Firebase Storage. Hapus foto untuk melanjutkan tanpa gambar.'
          );
        }
      }

      if (editingPost && profile) {
        await updateJobPost(editingPost.postId, {
          type,
          title,
          description,
          imageUrl: finalImageUrl,
          address,
          hasGps,
          approxLat,
          approxLng,
          ownerName: profile.displayName,
          ownerPhotoUrl: profile.photoUrl,
        });
      } else {
        await createJobPost({
          postId: targetPostId,
          ownerId,
          ownerName: resolvedOwnerName,
          ownerPhotoUrl: profile?.photoUrl || '',
          whatsappNumber: resolvedPhone,
          type,
          title,
          description,
          imageUrl: finalImageUrl,
          address,
          hasGps,
          approxLat,
          approxLng,
        });
        if (isGuest) {
          saveGuestInfo(resolvedOwnerName, resolvedPhone);
          addSavedGuestPostId(targetPostId);
        }
      }

      onSaved();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mempublikasikan postingan.'
      );
      setStep('edit');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingPost ? 'Edit Postingan' : 'Buat Postingan Baru'}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
        <header className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {editingPost
                ? 'Edit Postingan'
                : step === 'preview'
                ? 'Pratinjau Postingan'
                : 'Buat Postingan Gratis'}
            </h2>
            <p className="text-xs text-slate-500">
              Tanpa wajib daftar akun · Masa berlaku otomatis 90 hari
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {step === 'edit' ? (
            <form id="post-form" onSubmit={handleOpenPreview} className="space-y-4">
              {/* Guest identity fields when not logged in */}
              {isGuest && (
                <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4 space-y-3">
                  <p className="text-xs font-semibold text-blue-900">
                    Informasi Pembuat Postingan (Langsung tanpa daftar akun)
                  </p>
                  <div className="space-y-1">
                    <label htmlFor="guest-name" className="block text-xs font-semibold text-slate-800">
                      Nama Anda / Nama Usaha
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="guest-name"
                        type="text"
                        required
                        minLength={2}
                        maxLength={VALIDATION_LIMITS.DISPLAY_NAME_MAX}
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="Contoh: Toko Maju atau Budi"
                        className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="guest-wa" className="block text-xs font-semibold text-slate-800">
                      Nomor WhatsApp (+62)
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="guest-wa"
                        type="tel"
                        required
                        value={guestPhone}
                        onChange={(e) => setGuestPhone(e.target.value)}
                        placeholder="081234567890"
                        className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Category selection */}
              <div className="space-y-1.5">
                <span className="block text-sm font-semibold text-slate-800">
                  Jenis Postingan
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setType('mencari_karyawan')}
                    className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                      type === 'mencari_karyawan'
                        ? 'border-blue-700 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Briefcase className="w-4 h-4 shrink-0" />
                    Mencari Karyawan
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('mencari_pekerjaan')}
                    className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                      type === 'mencari_pekerjaan'
                        ? 'border-orange-600 bg-orange-50 text-orange-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <UserSearch className="w-4 h-4 shrink-0" />
                    Mencari Pekerjaan
                  </button>
                </div>
              </div>

              {/* Title */}
              <div className="space-y-1.5">
                <label htmlFor="post-title" className="block text-sm font-semibold text-slate-800">
                  Judul Postingan
                </label>
                <input
                  id="post-title"
                  type="text"
                  required
                  minLength={VALIDATION_LIMITS.TITLE_MIN}
                  maxLength={VALIDATION_LIMITS.TITLE_MAX}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    type === 'mencari_karyawan'
                      ? 'Contoh: Dicari Kasir & Barista Kedai Kopi'
                      : 'Contoh: Siap Kerja Supir SIM B1 / Teknisi AC'
                  }
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* Photo Upload */}
              <div className="space-y-2">
                <span className="block text-sm font-semibold text-slate-800">
                  Gambar atau Foto (Opsional)
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {activePreviewImage ? (
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                    <img
                      src={activePreviewImage}
                      alt="Pratinjau foto postingan"
                      className="w-full max-h-56 object-cover"
                    />
                    <div className="p-2.5 bg-white border-t border-slate-100 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Ganti Foto
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Hapus Foto
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full min-h-[104px] rounded-2xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100/70 transition-colors flex flex-col items-center justify-center gap-2 p-4 text-slate-600"
                  >
                    <ImagePlus className="w-6 h-6 text-blue-700" />
                    <span className="text-xs font-semibold text-slate-800">
                      Unggah Foto dari Galeri / Kamera
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Foto otomatis dikompresi agar ringan dan cepat dimuat
                    </span>
                  </button>
                )}
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label htmlFor="post-desc" className="block text-sm font-semibold text-slate-800">
                  Deskripsi Lengkap
                </label>
                <textarea
                  id="post-desc"
                  required
                  rows={5}
                  minLength={VALIDATION_LIMITS.DESCRIPTION_MIN}
                  maxLength={VALIDATION_LIMITS.DESCRIPTION_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan posisi pekerjaan, keahlian, jam kerja, persyaratan, atau wilayah kerja secara jelas. Jangan cantumkan permintaan biaya pendaftaran."
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* Required Work Location */}
              <div className="space-y-1.5">
                <label htmlFor="post-address" className="block text-sm font-semibold text-slate-800">
                  Lokasi Kerja <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="post-address"
                    type="text"
                    required
                    minLength={VALIDATION_LIMITS.ADDRESS_MIN}
                    maxLength={VALIDATION_LIMITS.ADDRESS_MAX}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={
                      type === 'mencari_karyawan'
                        ? 'Wajib diisi. Contoh: Kec. Padang Barat, Kota Padang'
                        : 'Wajib diisi. Contoh: Area Kota Padang / siap luar kota'
                    }
                    className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              {/* Required Work GPS Location Button */}
              <div
                className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                  hasGps
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-amber-200 bg-amber-50/60'
                }`}
              >
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-slate-900">
                    Lokasi Kerja GPS <span className="text-red-600">*</span>
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {hasGps
                      ? 'Lokasi kerja GPS aktif. Perkiraan jarak akan tampil tanpa membocorkan koordinat asli.'
                      : 'Wajib tekan tombol di samping untuk mengambil titik lokasi kerja berdasarkan GPS.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={gpsLoading}
                  onClick={handleToggleGps}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    hasGps
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-blue-700 text-white hover:bg-blue-800'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5" />
                  {gpsLoading
                    ? 'Mengambil...'
                    : hasGps
                    ? 'Lokasi GPS Aktif'
                    : 'Ambil Lokasi Kerja'}
                </button>
              </div>

              {profile && (
                <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-3.5 text-xs text-blue-900">
                  Identitas kontak diambil otomatis dari akun Anda: <strong>{profile.displayName}</strong> (WhatsApp terhubung aman).
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <p>{errorMsg}</p>
                </div>
              )}
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl bg-blue-50 border border-blue-100 p-3 text-xs text-blue-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />
                <span>Periksa kembali pratinjau postingan Anda sebelum diterbitkan secara gratis.</span>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                {activePreviewImage && (
                  <img
                    src={activePreviewImage}
                    alt={title}
                    className="w-full max-h-60 object-cover"
                  />
                )}
                <div className="p-4 space-y-3">
                  <div className="text-xs font-bold text-blue-700">
                    {type === 'mencari_karyawan' ? 'Mencari Karyawan' : 'Mencari Pekerjaan'} · Berlaku 90 Hari
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{title}</h3>
                  <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                    {description}
                  </p>
                  {address && (
                    <p className="text-xs text-slate-600 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        <strong>Lokasi Kerja:</strong> {address}
                        {hasGps ? ' · Jarak GPS Aktif' : ''}
                      </span>
                    </p>
                  )}
                  <div className="pt-3 border-t border-slate-100 text-xs text-slate-600">
                    Dipublikasikan oleh <strong>{resolvedOwnerName}</strong> · Tombol WhatsApp aktif otomatis
                  </div>
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {errorMsg}
                </div>
              )}
            </div>
          )}
        </div>

        <footer className="px-5 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2.5 shrink-0">
          {step === 'edit' ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                form="post-form"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 inline-flex items-center gap-2"
              >
                <Eye className="w-4 h-4" />
                Pratinjau
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setStep('edit')}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Ubah Kembali
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handlePublish}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-60 inline-flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                {submitting
                  ? 'Mempublikasikan...'
                  : editingPost
                  ? 'Simpan Perubahan'
                  : 'Publikasikan'}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
};
