import React from 'react';
import {
  Briefcase,
  UserSearch,
  MapPin,
  Calendar,
  Clock,
  ArrowRight,
  MessageCircle,
} from 'lucide-react';
import type { GeoPointApprox, JobPost } from '../types/loker';
import { formatDateId, getRemainingDays } from '../utils/dates';
import { calculateDistanceKm, formatApproxDistance } from '../utils/geo';

interface Props {
  post: JobPost;
  userLocation: GeoPointApprox | null;
  onSelect: (post: JobPost) => void;
  onWhatsApp: (post: JobPost) => void;
}

export const PostCard: React.FC<Props> = ({
  post,
  userLocation,
  onSelect,
  onWhatsApp,
}) => {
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

  return (
    <article className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-blue-300 transition-colors">
      {post.imageUrl ? (
        <div className="aspect-[16/10] w-full bg-slate-100 overflow-hidden">
          <img
            src={post.imageUrl}
            alt={post.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      ) : (
        <div
          className={`aspect-[16/9] w-full flex flex-col items-center justify-center p-4 ${
            isHiring ? 'bg-blue-50/70 text-blue-700' : 'bg-orange-50/70 text-orange-700'
          }`}
        >
          {isHiring ? (
            <Briefcase className="w-8 h-8 opacity-80" />
          ) : (
            <UserSearch className="w-8 h-8 opacity-80" />
          )}
          <span className="text-xs font-semibold mt-2">
            {isHiring ? 'Lowongan Karyawan' : 'Penawaran Keahlian & Jasa'}
          </span>
        </div>
      )}

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className={`font-bold ${isHiring ? 'text-blue-700' : 'text-orange-700'}`}>
              {isHiring ? 'Mencari Karyawan' : 'Mencari Pekerjaan'}
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="text-slate-500 inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              {formatDateId(post.createdAt)}
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="text-slate-500 inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              Sisa {Math.max(0, remainingDays)} hari
            </span>
          </div>

          <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug line-clamp-2">
            {post.title}
          </h3>

          <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
            {post.description}
          </p>
        </div>

        <div className="space-y-3 pt-3 border-t border-slate-100">
          {(post.address || approxDistance) && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {post.address && <span className="truncate max-w-[200px]">{post.address}</span>}
              {post.address && approxDistance && <span aria-hidden="true">·</span>}
              {approxDistance && (
                <span className="font-medium text-blue-700 tabular-nums">{approxDistance}</span>
              )}
            </div>
          )}

          <div className="flex items-center gap-2.5 min-w-0">
            {post.ownerPhotoUrl ? (
              <img
                src={post.ownerPhotoUrl}
                alt={post.ownerName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 shrink-0">
                {post.ownerName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <span className="text-xs font-semibold text-slate-800 truncate">
              {post.ownerName}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onWhatsApp(post)}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              WhatsApp
            </button>

            <button
              type="button"
              onClick={() => onSelect(post)}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              Detail
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
