import React, { useEffect, useRef, useState } from 'react';
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
  type ConfirmationResult,
} from 'firebase/auth';
import {
  Phone,
  User,
  KeyRound,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { createOrEnsureUserProfile, getUserProfile } from '../services/lokerService';
import { isValidIndonesianPhone, normalizeIndonesianPhone } from '../utils/phone';
import { useAuth } from '../contexts/AuthContext';

interface Props {
  onSuccess: () => void;
  onCancel?: () => void;
}

declare global {
  interface Window {
    recaptchaVerifier?: RecaptchaVerifier;
  }
}

const OTP_COOLDOWN_SECONDS = 60;

export const PhoneAuthView: React.FC<Props> = ({ onSuccess, onCancel }) => {
  const { firebaseUser, profile, refreshProfile } = useAuth();
  const [tab, setTab] = useState<'register' | 'login'>('register');
  const [displayName, setDisplayName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [step, setStep] = useState<'form' | 'otp' | 'complete_profile'>('form');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorSolution, setErrorSolution] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [needsConsoleSetup, setNeedsConsoleSetup] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [lastOtpPhone, setLastOtpPhone] = useState('');
  const [recaptchaMode, setRecaptchaMode] = useState<'invisible' | 'normal'>('invisible');

  // Always mounted container outside conditional step rendering so Resend OTP works reliably
  const recaptchaHostRef = useRef<HTMLDivElement>(null);

  // Resume profile completion if user already verified phone OTP but has no Firestore profile yet
  useEffect(() => {
    if (firebaseUser && firebaseUser.phoneNumber && !profile && step === 'form') {
      setNormalizedPhone(firebaseUser.phoneNumber);
      setStep('complete_profile');
    }
  }, [firebaseUser, profile, step]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  const clearRecaptcha = () => {
    if (window.recaptchaVerifier) {
      try {
        window.recaptchaVerifier.clear();
      } catch {
        // Ignore cleanup errors
      }
      window.recaptchaVerifier = undefined;
    }
    if (recaptchaHostRef.current) {
      recaptchaHostRef.current.innerHTML = '';
    }
  };

  useEffect(() => {
    return () => {
      clearRecaptcha();
    };
  }, []);

  const setupRecaptcha = async (mode: 'invisible' | 'normal'): Promise<RecaptchaVerifier> => {
    clearRecaptcha();

    if (!recaptchaHostRef.current) {
      throw new Error('Wadah verifikasi reCAPTCHA belum siap. Silakan muat ulang halaman.');
    }

    // Create a fresh inner mount node every time so reCAPTCHA never throws "already rendered"
    const mountNode = document.createElement('div');
    recaptchaHostRef.current.appendChild(mountNode);

    const verifier = new RecaptchaVerifier(auth, mountNode, {
      size: mode,
      callback: () => {
        // reCAPTCHA solved
      },
      'expired-callback': () => {
        setErrorMsg('Verifikasi keamanan reCAPTCHA kedaluwarsa.');
        setErrorSolution('Tekan kembali tombol Kirim Kode OTP untuk memverifikasi ulang.');
      },
      'error-callback': () => {
        setErrorMsg('Verifikasi reCAPTCHA gagal dimuat.');
        setErrorSolution(
          'Pastikan koneksi internet stabil, tidak diblokir pemblokir iklan, dan domain sudah terdaftar di Firebase Console.'
        );
      },
    });

    await verifier.render();
    window.recaptchaVerifier = verifier;
    return verifier;
  };

  const applyFirebaseAuthError = (err: unknown) => {
    const code = (err as { code?: string })?.code || '';
    const msg = (err as { message?: string })?.message || '';
    const currentHost =
      typeof window !== 'undefined' ? window.location.hostname : 'domain aplikasi';

    setNeedsConsoleSetup(false);
    setErrorSolution('');

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setErrorMsg('Koneksi internet terputus.');
      setErrorSolution('Periksa sambungan Wi-Fi atau data seluler Anda, lalu coba lagi.');
      return;
    }

    if (code === 'auth/network-request-failed') {
      setErrorMsg('Koneksi internet bermasalah saat menghubungi server Firebase.');
      setErrorSolution('Pastikan jaringan internet stabil dan tidak dibatasi firewall/VPN, lalu ulangi.');
      return;
    }

    if (
      code === 'auth/billing-not-enabled' ||
      msg.includes('BILLING_NOT_ENABLED')
    ) {
      setNeedsConsoleSetup(true);
      setErrorMsg('Cloud Billing belum dikonfigurasi pada proyek Firebase.');
      setErrorSolution(
        'Aktifkan paket Blaze (Cloud Billing) di Firebase Console untuk mengirim SMS OTP sungguhan, atau tambahkan nomor uji di menu "Phone numbers for testing".'
      );
      return;
    }

    if (
      msg.includes('SMS_REGION') ||
      msg.includes('REGION') ||
      code === 'auth/unsupported-country-code' ||
      msg.includes('TOO_SHORT')
    ) {
      setNeedsConsoleSetup(true);
      setErrorMsg('Wilayah Indonesia (+62) belum diizinkan atau nomor tidak sesuai kebijakan SMS.');
      setErrorSolution(
        'Buka Firebase Console → Authentication → Settings → SMS region policy, lalu izinkan Indonesia (+62).'
      );
      return;
    }

    if (code === 'auth/operation-not-allowed') {
      setNeedsConsoleSetup(true);
      setErrorMsg('Provider Phone Authentication belum diaktifkan di Firebase Console.');
      setErrorSolution(
        'Buka Firebase Console → Authentication → Sign-in method → Phone → aktifkan (Enable) → Save.'
      );
      return;
    }

    if (
      code === 'auth/unauthorized-domain' ||
      code === 'auth/app-not-authorized' ||
      code === 'auth/invalid-app-credential'
    ) {
      setNeedsConsoleSetup(true);
      setErrorMsg(`Domain aplikasi (${currentHost}) belum diizinkan atau verifikasi aplikasi ditolak.`);
      setErrorSolution(
        `Tambahkan "${currentHost}" ke Firebase Console → Authentication → Settings → Authorized domains.`
      );
      return;
    }

    if (
      code === 'auth/captcha-check-failed' ||
      code === 'auth/missing-recaptcha-token' ||
      msg.toLowerCase().includes('recaptcha')
    ) {
      setRecaptchaMode('normal');
      setErrorMsg('Verifikasi keamanan reCAPTCHA gagal.');
      setErrorSolution(
        'Centang kotak "Saya bukan robot" di bawah jika muncul, matikan ad-blocker, dan pastikan domain terdaftar di Authorized Domains.'
      );
      return;
    }

    if (code === 'auth/invalid-phone-number') {
      setErrorMsg('Format nomor HP tidak valid.');
      setErrorSolution('Masukkan nomor HP Indonesia yang benar, misalnya 081234567890 atau +6281234567890.');
      return;
    }

    if (code === 'auth/too-many-requests') {
      setErrorMsg('Terlalu banyak permintaan kode OTP dari perangkat atau nomor ini.');
      setErrorSolution('Tunggu beberapa menit sebelum mengirim kode OTP lagi agar tidak diblokir sementara oleh Firebase.');
      return;
    }

    if (code === 'auth/quota-exceeded') {
      setNeedsConsoleSetup(true);
      setErrorMsg('Kuota pengiriman SMS OTP proyek Firebase telah tercapai.');
      setErrorSolution('Periksa batas kuota SMS di Firebase Console atau gunakan nomor uji untuk pengujian.');
      return;
    }

    if (code === 'auth/invalid-verification-code') {
      setErrorMsg('Kode OTP yang Anda masukkan salah.');
      setErrorSolution('Periksa kembali 6 digit angka pada SMS terbaru dari Firebase lalu ketik ulang dengan benar.');
      return;
    }

    if (code === 'auth/code-expired') {
      setErrorMsg('Kode OTP sudah kedaluwarsa.');
      setErrorSolution('Tekan tombol "Kirim Ulang OTP" untuk mendapatkan kode verifikasi baru.');
      return;
    }

    setErrorMsg(msg || 'Gagal memproses verifikasi nomor HP.');
    setErrorSolution('Periksa koneksi internet dan konfigurasi Firebase Authentication, lalu coba kembali.');
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (loading) return;

    setErrorMsg('');
    setErrorSolution('');
    setSuccessMsg('');
    setNeedsConsoleSetup(false);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setErrorMsg('Tidak ada koneksi internet.');
      setErrorSolution('Aktifkan data seluler atau Wi-Fi untuk mengirim kode OTP.');
      return;
    }

    if (step === 'form' && tab === 'register' && displayName.trim().length < 2) {
      setErrorMsg('Nama Pengguna / Usaha masih terlalu singkat.');
      setErrorSolution('Masukkan minimal 2 karakter untuk nama Anda atau nama usaha.');
      return;
    }

    const sourcePhone = step === 'otp' && normalizedPhone ? normalizedPhone : phoneInput;
    const normalized = normalizeIndonesianPhone(sourcePhone);
    if (!isValidIndonesianPhone(normalized)) {
      setErrorMsg('Nomor HP Indonesia tidak valid.');
      setErrorSolution('Gunakan nomor HP Indonesia dengan awalan 08 atau +628 (contoh: 081234567890).');
      return;
    }

    // Prevent spam/repeated OTP request to the same number before cooldown finishes
    if (resendCooldown > 0 && lastOtpPhone === normalized) {
      setErrorMsg(`Harap tunggu ${resendCooldown} detik sebelum mengirim ulang OTP.`);
      setErrorSolution('Periksa kotak masuk SMS Anda terlebih dahulu sebelum meminta kode baru.');
      return;
    }

    setLoading(true);
    try {
      const verifier = await setupRecaptcha(recaptchaMode);
      const confirmation = await signInWithPhoneNumber(auth, normalized, verifier);
      setConfirmationResult(confirmation);
      setNormalizedPhone(normalized);
      setLastOtpPhone(normalized);
      setOtpCode('');
      setStep('otp');
      setResendCooldown(OTP_COOLDOWN_SECONDS);
      setSuccessMsg(`Kode OTP berhasil dikirim ke ${normalized}.`);
    } catch (err) {
      clearRecaptcha();
      applyFirebaseAuthError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !confirmationResult) return;

    setErrorMsg('');
    setErrorSolution('');
    setSuccessMsg('');

    const cleanOtp = otpCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setErrorMsg('Kode OTP harus terdiri dari 6 digit angka.');
      setErrorSolution('Masukkan seluruh 6 angka kode verifikasi dari SMS.');
      return;
    }

    setLoading(true);
    try {
      const cred = await confirmationResult.confirm(cleanOtp);
      const user = cred.user;
      if (!user) {
        throw new Error('Verifikasi Firebase tidak mengembalikan sesi pengguna.');
      }

      const existingProfile = await getUserProfile(user.uid);
      if (existingProfile) {
        if (existingProfile.accountStatus === 'suspended') {
          await signOut(auth);
          setStep('form');
          setConfirmationResult(null);
          setErrorMsg('Akun ini sedang ditangguhkan oleh pengelola.');
          setErrorSolution('Hubungi pengelola aplikasi jika Anda merasa terjadi kekeliruan.');
          return;
        }
        await refreshProfile();
        clearRecaptcha();
        onSuccess();
        return;
      }

      if (tab === 'register' && displayName.trim().length >= 2) {
        await createOrEnsureUserProfile({
          uid: user.uid,
          displayName: displayName.trim(),
          phoneNumber: user.phoneNumber || normalizedPhone,
        });
        await refreshProfile();
        clearRecaptcha();
        onSuccess();
      } else {
        setStep('complete_profile');
      }
    } catch (err) {
      applyFirebaseAuthError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setErrorSolution('');
    if (displayName.trim().length < 2) {
      setErrorMsg('Nama Pengguna / Usaha minimal 2 karakter.');
      return;
    }
    const user = auth.currentUser;
    if (!user) {
      setStep('form');
      setErrorMsg('Sesi verifikasi tidak ditemukan. Silakan masuk ulang.');
      return;
    }
    setLoading(true);
    try {
      await createOrEnsureUserProfile({
        uid: user.uid,
        displayName: displayName.trim(),
        phoneNumber: user.phoneNumber || normalizedPhone,
      });
      await refreshProfile();
      clearRecaptcha();
      onSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setLoading(false);
    }
  };

  const currentHost =
    typeof window !== 'undefined' ? window.location.hostname : '';

  return (
    <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-slate-900">
            {step === 'otp'
              ? 'Verifikasi Kode OTP'
              : step === 'complete_profile'
              ? 'Lengkapi Nama Akun'
              : tab === 'register'
              ? 'Daftar Akun Gratis'
              : 'Masuk ke LOKER.DI'}
          </h2>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 px-2 py-1"
            >
              Tutup
            </button>
          )}
        </div>
        <p className="text-xs sm:text-sm text-slate-600">
          Cukup gunakan Nama dan Nomor HP / WhatsApp (+62). Tanpa email, tanpa kata sandi, dan tanpa akun Google.
        </p>
      </div>

      {step === 'form' && (
        <>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setErrorMsg('');
                setErrorSolution('');
              }}
              className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors ${
                tab === 'register'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Baru
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setErrorMsg('');
                setErrorSolution('');
              }}
              className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors ${
                tab === 'login'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Masuk
            </button>
          </div>

          <form onSubmit={handleSendOtp} className="space-y-4">
            {tab === 'register' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="block text-sm font-semibold text-slate-800">
                  Nama Pengguna / Usaha
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Contoh: Warung Kopi Jaya atau Budi Santoso"
                    className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-phone" className="block text-sm font-semibold text-slate-800">
                Nomor HP / WhatsApp (Indonesia +62)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-phone"
                  type="tel"
                  required
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="081234567890 atau +6281234567890"
                  className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
              <p className="text-xs text-slate-500">
                Nomor otomatis dinormalisasi ke format internasional +62 sebelum dikirim ke Firebase.
              </p>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold leading-relaxed">{errorMsg}</p>
                    {errorSolution && (
                      <p className="text-red-900 leading-relaxed">{errorSolution}</p>
                    )}
                  </div>
                </div>
                {needsConsoleSetup && (
                  <div className="pt-2 border-t border-red-200/70 text-[11px] text-red-950 space-y-1">
                    <p className="font-bold">Checklist Pengaturan Firebase Console:</p>
                    <ol className="list-decimal pl-4 space-y-0.5">
                      <li>Authentication → Sign-in method → Phone → Enable → Save.</li>
                      <li>Authentication → Settings → SMS region policy → Izinkan Indonesia (+62).</li>
                      <li>
                        Authentication → Settings → Authorized domains → Tambahkan{' '}
                        <code className="font-mono bg-red-100 px-1 rounded">{currentHost}</code>.
                      </li>
                      <li>Aktifkan Cloud Billing (Blaze) untuk SMS sungguhan, atau tambahkan nomor uji di <em>Phone numbers for testing</em>.</li>
                    </ol>
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
            >
              {loading ? 'Mengirim Kode OTP...' : 'Kirim Kode OTP'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </>
      )}

      {step === 'otp' && (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="rounded-xl bg-blue-50 border border-blue-100 p-3.5 flex items-start gap-2.5 text-xs text-blue-900">
            <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                {successMsg || `SMS kode OTP dikirim ke ${normalizedPhone}.`}
              </p>
              <p className="text-blue-800">
                Masukkan 6 digit kode OTP dari SMS atau kode nomor pengujian Firebase Console.
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="otp-code" className="block text-sm font-semibold text-slate-800">
              Kode OTP (6 Digit)
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="otp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-base font-mono tracking-widest text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">{errorMsg}</p>
                {errorSolution && <p>{errorSolution}</p>}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            {loading ? 'Memverifikasi OTP...' : 'Verifikasi & Masuk'}
          </button>

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setStep('form');
                setOtpCode('');
                setErrorMsg('');
                setErrorSolution('');
                setSuccessMsg('');
              }}
              className="text-slate-600 hover:text-slate-900 font-medium"
            >
              Ubah Nomor HP
            </button>
            <button
              type="button"
              disabled={resendCooldown > 0 || loading}
              onClick={() => handleSendOtp()}
              className="text-blue-700 font-semibold disabled:text-slate-400 inline-flex items-center gap-1 tabular-nums"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {resendCooldown > 0 ? `Kirim Ulang (${resendCooldown}s)` : 'Kirim Ulang OTP'}
            </button>
          </div>
        </form>
      )}

      {step === 'complete_profile' && (
        <form onSubmit={handleCompleteProfile} className="space-y-4">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">
            Nomor HP <strong className="tabular-nums">{normalizedPhone}</strong> telah terverifikasi. Lengkapi nama Anda untuk mulai membuat postingan.
          </div>
          <div className="space-y-1.5">
            <label htmlFor="complete-name" className="block text-sm font-semibold text-slate-800">
              Nama Pengguna / Usaha
            </label>
            <input
              id="complete-name"
              type="text"
              required
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Contoh: Toko Berkah atau Andi Pratama"
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          {errorMsg && (
            <p className="text-xs text-red-700 font-medium">{errorMsg}</p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 transition-colors"
          >
            {loading ? 'Menyimpan...' : 'Simpan & Mulai Gunakan LOKER.DI'}
          </button>
        </form>
      )}

      {/* Persistent reCAPTCHA container outside conditional step rendering */}
      <div className="pt-1 flex flex-col items-center gap-2">
        <div ref={recaptchaHostRef} />
        {step !== 'complete_profile' && (
          <button
            type="button"
            onClick={() => {
              clearRecaptcha();
              setRecaptchaMode((m) => (m === 'invisible' ? 'normal' : 'invisible'));
            }}
            className="text-[11px] text-slate-500 hover:text-slate-800 underline"
          >
            {recaptchaMode === 'invisible'
              ? 'Kesulitan verifikasi otomatis? Tampilkan kotak reCAPTCHA'
              : 'Gunakan verifikasi reCAPTCHA otomatis'}
          </button>
        )}
      </div>
    </div>
  );
};
