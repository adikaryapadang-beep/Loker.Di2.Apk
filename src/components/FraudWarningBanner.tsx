import React, { useState } from 'react';
import { ShieldAlert, ChevronDown, ChevronUp } from 'lucide-react';
import {
  FRAUD_WARNING_TITLE,
  FRAUD_WARNING_BULLETS,
  FRAUD_WARNING_FOOTER,
} from '../constants/legal';

interface Props {
  compact?: boolean;
}

export const FraudWarningBanner: React.FC<Props> = ({ compact = false }) => {
  const [expanded, setExpanded] = useState(!compact);

  return (
    <section
      aria-label="Peringatan Penipuan"
      className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 text-slate-800"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-amber-950 tracking-tight">
              {FRAUD_WARNING_TITLE}
            </h3>
            <p className="text-xs sm:text-sm text-amber-900 mt-0.5">
              Berhati-hatilah terhadap penipuan lowongan kerja.
            </p>
          </div>
        </div>
        {compact && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            {expanded ? 'Tutup' : 'Baca Lengkap'}
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        )}
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-amber-200/80 space-y-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
          <ul className="list-disc pl-5 space-y-1.5">
            {FRAUD_WARNING_BULLETS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="text-xs text-slate-600 leading-relaxed">{FRAUD_WARNING_FOOTER}</p>
        </div>
      )}
    </section>
  );
};
