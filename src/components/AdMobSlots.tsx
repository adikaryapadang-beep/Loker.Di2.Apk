import React, { useEffect, useState } from 'react';
import { X, Info, ExternalLink } from 'lucide-react';
import type { AdMobConfig } from '../types/loker';

const APP_OPEN_STORAGE_KEY = 'lokerdi_last_app_open_ad_ts';
const CONSENT_STORAGE_KEY = 'lokerdi_admob_consent_v1';

export const AdMobConsentPrompt: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!saved) {
        const timer = setTimeout(() => setVisible(true), 1200);
        return () => clearTimeout(timer);
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const handleChoice = (choice: 'personalized' | 'non_personalized') => {
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, choice);
    } catch {
      // Ignore
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-20 md:bottom-4 z-40 px-4 pointer-events-none">
      <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-2xl p-4 shadow-lg pointer-events-auto">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
          <div className="space-y-2 flex-1">
            <p className="text-xs sm:text-sm font-semibold text-slate-900">
              Persetujuan Privasi Iklan Google AdMob
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              LOKER.DI gratis digunakan karena didukung oleh iklan Google AdMob. Pilih preferensi privasi iklan Anda sesuai kebijakan Google.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleChoice('personalized')}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors whitespace-nowrap"
              >
                Setuju & Lanjutkan
              </button>
              <button
                type="button"
                onClick={() => handleChoice('non_personalized')}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                Iklan Non-Personalisasi
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AppOpenAdOverlay: React.FC<{ config: AdMobConfig }> = ({ config }) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!config.appOpenEnabled) return;
    try {
      const lastShown = Number(localStorage.getItem(APP_OPEN_STORAGE_KEY) || '0');
      const intervalMs = Math.max(1, config.appOpenFrequencyMinutes) * 60 * 1000;
      const now = Date.now();
      if (!lastShown || now - lastShown >= intervalMs) {
        setOpen(true);
        localStorage.setItem(APP_OPEN_STORAGE_KEY, String(now));
      }
    } catch {
      // Never block app if storage fails
    }
  }, [config.appOpenEnabled, config.appOpenFrequencyMinutes]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="App Open Ad Google AdMob"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-bold text-slate-900 tracking-wide">IKLAN</span>
            <span aria-hidden="true">·</span>
            <span>Google AdMob App Open</span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5"
          >
            <X className="w-4 h-4" />
            Lanjut ke Aplikasi
          </button>
        </div>

        <div className="p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-700 font-bold text-lg flex items-center justify-center mx-auto border border-blue-100">
            Ad
          </div>
          <div className="space-y-1">
            <h4 className="text-base font-bold text-slate-900">
              {config.testMode ? 'Slot Uji App Open AdMob' : 'Sponsor Resmi'}
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              {config.testMode
                ? 'Menampilkan iklan pengujian Google AdMob (Test Mode). Pada APK Android produksi, SDK AdMob native akan memuat iklan otomatis dari unit ID Anda.'
                : 'Layanan LOKER.DI 100% gratis berkat dukungan mitra iklan resmi.'}
            </p>
          </div>
          <p className="text-[11px] font-mono text-slate-400 break-all">
            Unit: {config.appOpenUnitId}
          </p>
        </div>
      </div>
    </div>
  );
};

export const NativeAdCard: React.FC<{ config: AdMobConfig }> = ({ config }) => {
  return (
    <aside
      aria-label="Iklan Native Google AdMob"
      className="bg-slate-100/80 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-800">IKLAN / SPONSORED</span>
          <span aria-hidden="true">·</span>
          <span>Google AdMob Native</span>
        </div>
        {config.testMode && <span className="font-mono text-[11px]">Mode Uji</span>}
      </div>

      <div className="flex items-start gap-3.5">
        <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-blue-700 font-bold text-sm shrink-0">
          AdMob
        </div>
        <div className="flex-1 min-w-0 space-y-1">
          <h4 className="text-sm font-semibold text-slate-900">
            {config.testMode
              ? 'Slot Iklan Native Pengujian Google AdMob'
              : 'Promosi Mitra Terverifikasi'}
          </h4>
          <p className="text-xs text-slate-600 leading-relaxed">
            Area iklan terpisah yang ditandai jelas agar tidak menyerupai postingan lowongan pengguna.
          </p>
          <p className="text-[11px] font-mono text-slate-400 truncate">
            {config.nativeUnitId}
          </p>
        </div>
      </div>
    </aside>
  );
};

export const BannerAdBar: React.FC<{ config: AdMobConfig }> = ({ config }) => {
  if (!config.bannerEnabled) return null;

  return (
    <aside
      aria-label="Banner Iklan Google AdMob"
      className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-[11px] font-bold text-slate-700 shrink-0">IKLAN</span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-800 truncate">
            {config.testMode
              ? 'Google AdMob Test Banner (320x50 Adaptive)'
              : 'Banner Sponsor Google AdMob'}
          </p>
          <p className="text-[11px] font-mono text-slate-400 truncate">
            {config.bannerUnitId}
          </p>
        </div>
      </div>
      <a
        href="https://admob.google.com"
        target="_blank"
        rel="noopener noreferrer"
        className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1 shrink-0"
      >
        Info
        <ExternalLink className="w-3.5 h-3.5" />
      </a>
    </aside>
  );
};
