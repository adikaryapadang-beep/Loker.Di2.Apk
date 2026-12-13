import React, { useMemo, useState } from 'react';
import { Briefcase, UserSearch, Plus, Search, RefreshCw } from 'lucide-react';
import type { AdMobConfig, GeoPointApprox, JobPost, PostType } from '../types/loker';
import { FraudWarningBanner } from './FraudWarningBanner';
import { BannerAdBar, NativeAdCard } from './AdMobSlots';
import { PostCard } from './PostCard';

interface Props {
  posts: JobPost[];
  loading: boolean;
  adConfig: AdMobConfig;
  userLocation: GeoPointApprox | null;
  onRefresh: () => void;
  onCreatePost: () => void;
  onSelectPost: (post: JobPost) => void;
  onOpenSearch: () => void;
}

export const HomeView: React.FC<Props> = ({
  posts,
  loading,
  adConfig,
  userLocation,
  onRefresh,
  onCreatePost,
  onSelectPost,
  onOpenSearch,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | PostType>('all');
  const [quickQuery, setQuickQuery] = useState('');

  const filtered = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (categoryFilter !== 'all' && p.type !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.ownerName.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q)
      );
    });
  }, [posts, categoryFilter, quickQuery]);

  return (
    <div className="space-y-6">
      {/* Hero Section */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-5 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <img
                src="/src/assets/images/loker_brand_icon_1797124029426.jpg"
                alt="Logo LOKER.DI"
                className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
              />
              <div>
                <span className="text-lg font-extrabold tracking-tight text-blue-800 block leading-none">
                  LOKER.DI
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  Papan Informasi Pekerjaan Gratis Indonesia
                </span>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight text-balance">
              Temukan Pekerjaan, Temukan Karyawan
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
              Pasang lowongan kerja atau tawarkan keahlian Anda secara gratis dengan masa berlaku 90 hari. Daftar cukup menggunakan nama dan nomor HP (+62).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onCreatePost}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-orange-600 text-white text-sm font-bold hover:bg-orange-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Buat Postingan Gratis
            </button>
            <button
              type="button"
              onClick={onOpenSearch}
              className="min-h-[48px] px-4 py-3 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Search className="w-4 h-4 text-blue-700" />
              Cari Lowongan
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[190px] bg-slate-100">
          <img
            src="/src/assets/images/loker_hero_scene_1797124029995.jpg"
            alt="Pengusaha dan pencari kerja Indonesia berjabat tangan"
            className="w-full h-full object-cover lg:h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-950/10 to-transparent flex items-end p-4">
            <p className="text-xs font-semibold text-white">
              Tanpa biaya pendaftaran · Hubungi langsung via WhatsApp
            </p>
          </div>
        </div>
      </section>

      {/* Primary Two Category Action Buttons (Bagian 8) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5" aria-label="Pilih Kategori">
        <button
          type="button"
          onClick={() =>
            setCategoryFilter((prev) =>
              prev === 'mencari_karyawan' ? 'all' : 'mencari_karyawan'
            )
          }
          className={`group text-left rounded-2xl border overflow-hidden flex items-center gap-4 p-3.5 transition-colors ${
            categoryFilter === 'mencari_karyawan'
              ? 'border-blue-700 bg-blue-50/70'
              : 'border-slate-200 bg-white hover:border-blue-300'
          }`}
        >
          <img
            src="/src/assets/images/loker_category_employer_1797124032186.jpg"
            alt="Kategori Mencari Karyawan"
            className="w-20 h-16 rounded-xl object-cover shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-sm sm:text-base font-extrabold text-blue-800">
              <Briefcase className="w-4 h-4 shrink-0" />
              <span>MENCARI KARYAWAN</span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
              Lowongan kerja dari usaha, toko, UMKM, dan perusahaan.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setCategoryFilter((prev) =>
              prev === 'mencari_pekerjaan' ? 'all' : 'mencari_pekerjaan'
            )
          }
          className={`group text-left rounded-2xl border overflow-hidden flex items-center gap-4 p-3.5 transition-colors ${
            categoryFilter === 'mencari_pekerjaan'
              ? 'border-orange-600 bg-orange-50/70'
              : 'border-slate-200 bg-white hover:border-orange-300'
          }`}
        >
          <img
            src="/src/assets/images/loker_category_seeker_1797124030668.jpg"
            alt="Kategori Mencari Pekerjaan"
            className="w-20 h-16 rounded-xl object-cover shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-sm sm:text-base font-extrabold text-orange-700">
              <UserSearch className="w-4 h-4 shrink-0" />
              <span>MENCARI PEKERJAAN</span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
              Pencari kerja yang menawarkan tenaga, pengalaman, dan keahlian.
            </p>
          </div>
        </button>
      </section>

      {/* Fraud Warning #1: Home Page */}
      <FraudWarningBanner compact />

      {/* AdMob Banner Area */}
      <BannerAdBar config={adConfig} />

      {/* Quick Search + Feed Header */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">
              Postingan Terbaru
            </h2>
            {categoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                (Tampilkan Semua)
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-1 sm:max-w-sm">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Filter cepat judul atau kota..."
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Muat ulang daftar"
              className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading && posts.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 bg-white border border-slate-200 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
            <h3 className="text-base font-bold text-slate-900">
              Belum Ada Postingan Aktif Saat Ini
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
              Jadilah yang pertama mempublikasikan lowongan kerja atau menawarkan keahlian Anda di LOKER.DI secara gratis.
            </p>
            <button
              type="button"
              onClick={onCreatePost}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Buat Postingan Pertama
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((post, idx) => (
              <React.Fragment key={post.postId}>
                <PostCard
                  post={post}
                  userLocation={userLocation}
                  onSelect={onSelectPost}
                />
                {(idx + 1) % Math.max(2, adConfig.nativeAdInterval) === 0 && (
                  <div className="md:col-span-2 lg:col-span-3">
                    <NativeAdCard config={adConfig} />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
