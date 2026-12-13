import React, { useMemo, useState } from 'react';
import { Search, Navigation, X } from 'lucide-react';
import type { GeoPointApprox, JobPost, PostType } from '../types/loker';
import { PostCard } from './PostCard';
import { calculateDistanceKm, requestApproximateLocation } from '../utils/geo';

interface Props {
  posts: JobPost[];
  userLocation: GeoPointApprox | null;
  onUpdateUserLocation: (loc: GeoPointApprox | null) => void;
  onSelectPost: (post: JobPost) => void;
}

export const SearchView: React.FC<Props> = ({
  posts,
  userLocation,
  onUpdateUserLocation,
  onSelectPost,
}) => {
  const [queryText, setQueryText] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | PostType>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'nearest'>('newest');
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsError, setGpsError] = useState('');

  const handleEnableLocationSort = async () => {
    if (sortBy === 'nearest' && userLocation) {
      setSortBy('newest');
      return;
    }
    setGpsBusy(true);
    setGpsError('');
    try {
      const loc = await requestApproximateLocation();
      onUpdateUserLocation(loc);
      setSortBy('nearest');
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

    if (sortBy === 'nearest' && userLocation) {
      return [...list].sort((a, b) => {
        const distA =
          a.hasGps && a.approxLat !== null && a.approxLng !== null
            ? calculateDistanceKm(userLocation, { lat: a.approxLat, lng: a.approxLng })
            : Number.MAX_SAFE_INTEGER;
        const distB =
          b.hasGps && b.approxLat !== null && b.approxLng !== null
            ? calculateDistanceKm(userLocation, { lat: b.approxLat, lng: b.approxLng })
            : Number.MAX_SAFE_INTEGER;
        return distA - distB;
      });
    }

    return list;
  }, [posts, queryText, typeFilter, sortBy, userLocation]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Pencarian Informasi</h1>
        <p className="text-xs sm:text-sm text-slate-600">
          Cari berdasarkan judul, deskripsi keahlian, nama pemilik akun, atau kota/alamat.
        </p>
      </div>

      <div className="space-y-3">
        <div className="relative">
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

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                typeFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('mencari_karyawan')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                typeFilter === 'mencari_karyawan'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Mencari Karyawan
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('mencari_pekerjaan')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                typeFilter === 'mencari_pekerjaan'
                  ? 'bg-white text-orange-700 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Mencari Pekerjaan
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSortBy('newest')}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap ${
              sortBy === 'newest'
                ? 'border-blue-700 bg-blue-50 text-blue-800'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            Terbaru
          </button>

          <button
            type="button"
            disabled={gpsBusy}
            onClick={handleEnableLocationSort}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              sortBy === 'nearest'
                ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            {gpsBusy ? 'Mencari Lokasi...' : 'Lokasi Terdekat'}
          </button>
        </div>

        {gpsError && <p className="text-xs text-red-700">{gpsError}</p>}
      </div>

      <p className="text-xs text-slate-500 tabular-nums">
        Menampilkan {filteredPosts.length} postingan aktif
      </p>

      {filteredPosts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-bold text-slate-900">Tidak ada hasil yang cocok</p>
          <p className="text-xs text-slate-500">
            Coba kata kunci lain atau ubah filter kategori.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPosts.map((post) => (
            <PostCard
              key={post.postId}
              post={post}
              userLocation={userLocation}
              onSelect={onSelectPost}
            />
          ))}
        </div>
      )}
    </div>
  );
};
