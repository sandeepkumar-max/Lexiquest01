import React, { useState } from 'react';
import type { StoryContentType } from '../../types/storyLibrary';

interface StoryCoverArtProps {
  id: string;
  title: string;
  coverImage?: string;
  contentType: StoryContentType;
  categoryName?: string;
  className?: string;
}

export const StoryCoverArt: React.FC<StoryCoverArtProps> = ({
  id,
  title,
  coverImage,
  contentType,
  categoryName = '',
  className = 'w-full h-full',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (coverImage && !imgFailed) {
    return (
      <img
        src={coverImage}
        alt={title}
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
        className={`${className} object-cover`}
      />
    );
  }

  // Rich, zero-latency illustrated SVG covers per starter story / category / type
  if (id === 'ser_dream_comes_true' || id === 'cat_motivation') {
    return (
      <svg viewBox="0 0 320 200" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="g_dream" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#312E81" />
            <stop offset="55%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>
        <rect width="320" height="200" fill="url(#g_dream)" />
        <circle cx="255" cy="115" r="46" fill="#FDE68A" opacity="0.85" />
        <path d="M0 155 Q90 130 175 150 T320 140 L320 200 L0 200 Z" fill="#1E1B4B" opacity="0.7" />
        <path d="M195 160 L215 90 L235 160 Z" fill="#312E81" />
        <circle cx="215" cy="72" r="32" fill="#4C1D95" opacity="0.85" />
        <rect x="200" y="138" width="26" height="16" rx="3" fill="#FEF3C7" />
      </svg>
    );
  }

  if (id === 'ser_science_fair' || categoryName.toLowerCase() === 'science') {
    return (
      <svg viewBox="0 0 200 260" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="g_sci" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
        </defs>
        <rect width="200" height="260" fill="url(#g_sci)" />
        <circle cx="45" cy="60" r="3" fill="#93C5FD" />
        <circle cx="155" cy="48" r="2.5" fill="#FDE68A" />
        <circle cx="130" cy="85" r="2" fill="#67E8F9" />
        <path d="M75 110 L75 140 L48 195 Q44 205 55 205 L145 205 Q156 205 152 195 L125 140 L125 110 Z" fill="#38BDF8" opacity="0.35" stroke="#7DD3FC" strokeWidth="4" />
        <path d="M58 180 L142 180 L148 196 Q150 202 142 202 L58 202 Q50 202 52 196 Z" fill="#22D3EE" opacity="0.85" />
        <circle cx="88" cy="170" r="6" fill="#A5F3FC" />
        <circle cx="112" cy="160" r="4" fill="#A5F3FC" />
      </svg>
    );
  }

  if (id === 'st_lost_letter' || categoryName.toLowerCase() === 'emotion') {
    return (
      <svg viewBox="0 0 200 260" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="g_let" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#431407" />
            <stop offset="100%" stopColor="#9A3412" />
          </linearGradient>
        </defs>
        <rect width="200" height="260" fill="url(#g_let)" />
        <rect x="30" y="105" width="140" height="90" rx="10" fill="#FDE68A" />
        <path d="M30 112 L100 162 L170 112" fill="none" stroke="#D97706" strokeWidth="5" strokeLinecap="round" />
        <circle cx="100" cy="158" r="11" fill="#DC2626" />
      </svg>
    );
  }

  if (id === 'nov_beyond_hills' || categoryName.toLowerCase() === 'adventure') {
    return (
      <svg viewBox="0 0 200 260" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="g_hil" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0EA5E9" />
            <stop offset="60%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#065F46" />
          </linearGradient>
        </defs>
        <rect width="200" height="260" fill="url(#g_hil)" />
        <circle cx="150" cy="65" r="24" fill="#FEF08A" opacity="0.9" />
        <path d="M0 175 L60 115 L120 165 L170 110 L200 150 L200 260 L0 260 Z" fill="#047857" />
        <path d="M0 205 L80 155 L155 195 L200 170 L200 260 L0 260 Z" fill="#064E3B" />
      </svg>
    );
  }

  if (id === 'st_kind_neighbor' || categoryName.toLowerCase() === 'friendship') {
    return (
      <svg viewBox="0 0 200 260" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="g_nei" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#065F46" />
            <stop offset="100%" stopColor="#65A30D" />
          </linearGradient>
        </defs>
        <rect width="200" height="260" fill="url(#g_nei)" />
        <path d="M45 145 L100 100 L155 145 V205 H45 Z" fill="#FEF3C7" />
        <path d="M35 148 L100 94 L165 148" fill="none" stroke="#B45309" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="86" y="165" width="28" height="40" rx="3" fill="#92400E" />
        <circle cx="100" cy="65" r="18" fill="#FDE047" opacity="0.85" />
      </svg>
    );
  }

  if (id === 'nov_silent_hero' || categoryName.toLowerCase() === 'life lessons') {
    return (
      <svg viewBox="0 0 200 260" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="g_her" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#581C87" />
            <stop offset="60%" stopColor="#DB2777" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>
        <rect width="200" height="260" fill="url(#g_her)" />
        <circle cx="100" cy="115" r="38" fill="#FDE68A" opacity="0.9" />
        <path d="M0 190 L70 145 L130 175 L200 140 L200 260 L0 260 Z" fill="#1E1B4B" />
        <circle cx="100" cy="128" r="8" fill="#1E1B4B" />
        <rect x="95" y="136" width="10" height="26" rx="4" fill="#1E1B4B" />
      </svg>
    );
  }

  if (contentType === 'audio_story') {
    return (
      <svg viewBox="0 0 200 260" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="g_aud" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1E1B4B" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
        <rect width="200" height="260" fill="url(#g_aud)" />
        <circle cx="100" cy="135" r="52" fill="#818CF8" opacity="0.22" />
        <path d="M62 140 A38 38 0 0 1 138 140" fill="none" stroke="#E0E7FF" strokeWidth="8" strokeLinecap="round" />
        <rect x="52" y="135" width="18" height="36" rx="8" fill="#A5B4FC" />
        <rect x="130" y="135" width="18" height="36" rx="8" fill="#A5B4FC" />
      </svg>
    );
  }

  // Default rich cover gradient by contentType
  const bg =
    contentType === 'series'
      ? 'from-purple-700 via-indigo-700 to-violet-900'
      : contentType === 'novel'
        ? 'from-emerald-700 via-teal-700 to-slate-900'
        : 'from-indigo-600 via-purple-700 to-slate-900';

  return (
    <div className={`${className} bg-gradient-to-br ${bg} flex items-center justify-center`}>
      <span className="text-white/25 text-4xl font-black select-none">{title.slice(0, 1).toUpperCase()}</span>
    </div>
  );
};
