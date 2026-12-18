import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  ChevronDown,
  Check,
  X,
  Plus,
  RefreshCw,
} from 'lucide-react';
import type { AdMobConfig, GeoPointApprox, JobPost, PostType } from '../types/loker';
import { PostCard } from './PostCard';
import { FraudWarningBanner } from './FraudWarningBanner';
import { BannerAdBar, NativeAdCard } from './AdMobSlots';
import { calculateDistanceKm, requestApproximateLocation } from '../utils/geo';
import { toDate } from '../utils/dates';

interface Props {
  posts: JobPost[];
  loading: boolean;
  error?: string;
  adConfig: AdMobConfig;
  userLocation: GeoPointApprox | null;
  onUpdateUserLocation: (loc: GeoPointApprox | null) => void;
  onRefresh: () => void;
  onCreatePost: () => void;
  onSelectPost: (post: JobPost) => void;
  onWhatsAppPost: (post: JobPost) => void;
}

export const SearchView: React.FC<Props> = ({
  posts,
  loading,
  error = '',
  adConfig,
  userLocation,
  onUpdateUserLocation,
  onRefresh,
  onCreatePost,
  onSelectPost,
  onWhatsAppPost,
}) => {
  const [queryText, setQueryText] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | PostType>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'nearest' | 'farthest'>('newest');
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const filterMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!filterMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setFilterMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [filterMenuOpen]);

  const sortLabels: Record<'newest' | 'oldest' | 'nearest' | 'farthest', string> = {
    newest: 'Terbaru',
    oldest: 'Terlama',
    nearest: 'Terdekat',
    farthest: 'Terjauh',
  };

  const handleToggleType = (selected: PostType) => {
    setTypeFilter((prev) => (prev === selected ? 'all' : selected));
  };

  const handleSortFilterChange = async (nextSort: 'newest' | 'oldest' | 'nearest' | 'farthest') => {
    setFilterMenuOpen(false);
    setGpsError('');
    if (nextSort === 'newest' || nextSort === 'oldest') {
      setSortBy(nextSort);
      return;
    }
    if (userLocation) {
      setSortBy(nextSort);
      return;
    }
    setGpsBusy(true);
    try {
      const loc = await requestApproximateLocation();
      onUpdateUserLocation(loc);
      setSortBy(nextSort);
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Gagal mengakses lokasi.');
    } finally {
      setGpsBusy(false);
    }
  };

  const filteredPosts = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const list = posts.filter((post) => {
      if (typeFilter !== 'all' && post.type !== typeFilter) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.description.toLowerCase().includes(q) ||
        post.ownerName.toLowerCase().includes(q) ||
        post.address.toLowerCase().includes(q) ||
        (post.type === 'mencari_karyawan' ? 'mencari karyawan' : 'mencari pekerjaan').includes(q)
      );
    });

    if ((sortBy === 'nearest' || sortBy === 'farthest') && userLocation) {
      return [...list].sort((a, b) => {
        const hasA = a.hasGps && a.approxLat !== null && a.approxLng !== null;
        const hasB = b.hasGps && b.approxLat !== null && b.approxLng !== null;
        if (!hasA && !hasB) return 0;
        if (!hasA) return 1;
        if (!hasB) return -1;
        const distA = calculateDistanceKm(userLocation, { lat: a.approxLat!, lng: a.approxLng! });
        const distB = calculateDistanceKm(userLocation, { lat: b.approxLat!, lng: b.approxLng! });
        return sortBy === 'nearest' ? distA - distB : distB - distA;
      });
    }

    if (sortBy === 'oldest') {
      return [...list].sort((a, b) => {
        const timeA = toDate(a.createdAt)?.getTime() ?? Date.now();
        const timeB = toDate(b.createdAt)?.getTime() ?? Date.now();
        return timeA - timeB;
      });
    }

    return [...list].sort((a, b) => {
      const timeA = toDate(a.createdAt)?.getTime() ?? Date.now();
      const timeB = toDate(b.createdAt)?.getTime() ?? Date.now();
      return timeB - timeA;
    });
  }, [posts, queryText, typeFilter, sortBy, userLocation]);

  return (
    <div className="space-y-5">
      {/* Compact Header & Direct Post CTA (no login required) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/src/assets/images/loker_brand_icon_1797124029426.jpg"
            alt="Logo LOKER.DI"
            className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
          />
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-tight">
              Temukan Pekerjaan, Temukan Karyawan
            </h1>
            <p className="text-xs text-slate-600">
              Langsung cari atau buat postingan gratis tanpa harus mendaftar akun.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCreatePost}
          className="min-h-[46px] px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-bold hover:bg-orange-700 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Buat Postingan Gratis
        </button>
      </div>

      {/* Fraud Warning */}
      <FraudWarningBanner compact />

      {/* Search Input & Filters */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Cari kasir, supir, barista, nama usaha, atau kota..."
              className="w-full min-h-[48px] pl-11 pr-10 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => setQueryText('')}
                aria-label="Hapus kata kunci"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Muat ulang postingan"
            className="min-h-[48px] min-w-[48px] rounded-2xl border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-50 shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              aria-pressed={typeFilter === 'mencari_karyawan'}
              onClick={() => handleToggleType('mencari_karyawan')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                typeFilter === 'mencari_karyawan'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mencari Karyawan
            </button>
            <button
              type="button"
              aria-pressed={typeFilter === 'mencari_pekerjaan'}
              onClick={() => handleToggleType('mencari_pekerjaan')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                typeFilter === 'mencari_pekerjaan'
                  ? 'bg-white text-orange-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mencari Pekerjaan
            </button>
          </div>

          <div ref={filterMenuRef} className="relative">
            <button
              type="button"
              disabled={gpsBusy}
              aria-haspopup="menu"
              aria-expanded={filterMenuOpen}
              onClick={() => setFilterMenuOpen((prev) => !prev)}
              className={`min-h-[46px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                filterMenuOpen || sortBy !== 'newest'
                  ? 'border-blue-700 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span>Filter: {gpsBusy ? 'Mencari Lokasi...' : sortLabels[sortBy]}</span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform ${
                  filterMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {filterMenuOpen && (
              <div
                role="menu"
                aria-label="Pilihan filter urutan"
                className="absolute left-0 sm:right-0 sm:left-auto mt-2 w-48 rounded-2xl border border-slate-200 bg-white shadow-lg p-1.5 z-30 space-y-0.5"
              >
                {(['newest', 'oldest', 'nearest', 'farthest'] as const).map((option) => {
                  const active = sortBy === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => handleSortFilterChange(option)}
                      className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors ${
                        active
                          ? 'bg-blue-50 text-blue-800'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>{sortLabels[option]}</span>
                      {active && <Check className="w-4 h-4 text-blue-700 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {gpsError && <p className="text-xs text-red-700">{gpsError}</p>}
      </div>

      <BannerAdBar config={adConfig} />

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-red-900">
          <span>Gagal memuat postingan publik: {error}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-red-700 text-white font-semibold hover:bg-red-800"
          >
            Muat Ulang
          </button>
        </div>
      )}

      <p className="text-xs text-slate-500 tabular-nums">
        Menampilkan {filteredPosts.length} postingan aktif
      </p>

      {loading && posts.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
          <p className="text-base font-bold text-slate-900">
            {posts.length === 0 ? 'Belum ada postingan aktif saat ini' : 'Tidak ada hasil yang cocok'}
          </p>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
            {posts.length === 0
              ? 'Siapa pun bisa langsung membuat postingan lowongan atau menawarkan keahlian secara gratis tanpa perlu mendaftar akun.'
              : 'Coba kata kunci lain atau ubah filter kategori.'}
          </p>
          {posts.length === 0 && (
            <button
              type="button"
              onClick={onCreatePost}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Buat Postingan Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPosts.map((post, idx) => (
            <React.Fragment key={post.postId}>
              <PostCard
                post={post}
                userLocation={userLocation}
                onSelect={onSelectPost}
                onWhatsApp={onWhatsAppPost}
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
    </div>
  );
};
