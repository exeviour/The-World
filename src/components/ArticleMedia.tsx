import React, { useState } from 'react';
import { Newspaper } from 'lucide-react';
import { EditorialPlateVariant } from '../types/news';

interface ArticleMediaProps {
  imageUrl?: string;
  imageAlt: string;
  title: string;
  category: string;
  editorialPlate?: EditorialPlateVariant;
  className?: string;
}

function EditorialPlateSvg({
  variant = 'cinema-grid',
  category,
}: {
  variant?: EditorialPlateVariant;
  category: string;
}) {
  const palettes: Record<
    EditorialPlateVariant,
    { bg: string; accent: string; stroke: string }
  > = {
    'cinema-grid': {
      bg: 'from-slate-900 via-slate-800 to-sky-950',
      accent: '#38bdf8',
      stroke: 'rgba(248, 250, 252, 0.16)',
    },
    'quantum-wave': {
      bg: 'from-sky-950 via-slate-900 to-indigo-950',
      accent: '#0ea5e9',
      stroke: 'rgba(56, 189, 248, 0.22)',
    },
    'health-pulse': {
      bg: 'from-slate-900 via-teal-950 to-slate-950',
      accent: '#2dd4bf',
      stroke: 'rgba(45, 212, 191, 0.22)',
    },
    'global-meridian': {
      bg: 'from-slate-900 via-emerald-950 to-slate-950',
      accent: '#34d399',
      stroke: 'rgba(52, 211, 153, 0.2)',
    },
    'market-horizon': {
      bg: 'from-slate-900 via-indigo-950 to-slate-950',
      accent: '#60a5fa',
      stroke: 'rgba(96, 165, 250, 0.22)',
    },
    'civic-forum': {
      bg: 'from-slate-900 via-blue-950 to-slate-950',
      accent: '#38bdf8',
      stroke: 'rgba(148, 163, 184, 0.18)',
    },
    'court-scales': {
      bg: 'from-zinc-900 via-slate-900 to-amber-950',
      accent: '#fbbf24',
      stroke: 'rgba(251, 191, 36, 0.16)',
    },
    'diaspora-bridge': {
      bg: 'from-slate-900 via-cyan-950 to-sky-950',
      accent: '#22d3ee',
      stroke: 'rgba(34, 211, 238, 0.18)',
    },
    'sports-arena': {
      bg: 'from-slate-900 via-emerald-950 to-teal-950',
      accent: '#4ade80',
      stroke: 'rgba(74, 222, 128, 0.18)',
    },
    'africa-continent': {
      bg: 'from-stone-900 via-slate-900 to-amber-950',
      accent: '#f59e0b',
      stroke: 'rgba(245, 158, 11, 0.18)',
    },
    'literary-folio': {
      bg: 'from-stone-900 via-zinc-900 to-rose-950',
      accent: '#fb7185',
      stroke: 'rgba(251, 113, 133, 0.18)',
    },
    'debate-podium': {
      bg: 'from-slate-900 via-indigo-950 to-sky-950',
      accent: '#818cf8',
      stroke: 'rgba(129, 140, 248, 0.2)',
    },
  };

  const palette = palettes[variant] ?? palettes['cinema-grid'];

  return (
    <div
      className={`relative w-full h-full bg-gradient-to-br ${palette.bg} flex items-center justify-center overflow-hidden select-none`}
      role="img"
      aria-label={`${category} editorial illustration`}
    >
      <svg
        viewBox="0 0 400 300"
        className="w-full h-full object-cover"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id={`grid-${variant}`}
            width="32"
            height="32"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke={palette.stroke}
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="400" height="300" fill={`url(#grid-${variant})`} />
        {variant === 'cinema-grid' && (
          <g>
            <rect
              x="64"
              y="56"
              width="272"
              height="188"
              rx="12"
              fill="none"
              stroke={palette.accent}
              strokeWidth="2"
              strokeOpacity="0.65"
            />
            <circle
              cx="200"
              cy="150"
              r="54"
              fill="none"
              stroke={palette.accent}
              strokeWidth="2"
              strokeOpacity="0.8"
            />
            <circle cx="200" cy="150" r="14" fill={palette.accent} fillOpacity="0.85" />
          </g>
        )}
        {variant === 'quantum-wave' && (
          <g fill="none" stroke={palette.accent} strokeWidth="2">
            <path d="M 0 150 Q 100 60 200 150 T 400 150" strokeOpacity="0.85" />
            <path d="M 0 175 Q 100 85 200 175 T 400 175" strokeOpacity="0.45" />
            <path d="M 0 125 Q 100 35 200 125 T 400 125" strokeOpacity="0.45" />
          </g>
        )}
        {variant === 'health-pulse' && (
          <g fill="none" stroke={palette.accent} strokeWidth="2.5">
            <path
              d="M 0 158 L 110 158 L 138 110 L 166 205 L 198 85 L 228 190 L 254 158 L 400 158"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity="0.85"
            />
            <circle cx="198" cy="85" r="5" fill={palette.accent} />
          </g>
        )}
        {variant === 'global-meridian' && (
          <g fill="none" stroke={palette.accent} strokeWidth="1.75">
            <circle cx="200" cy="150" r="88" strokeOpacity="0.7" />
            <ellipse cx="200" cy="150" rx="44" ry="88" strokeOpacity="0.55" />
            <line x1="112" y1="150" x2="288" y2="150" strokeOpacity="0.55" />
            <line x1="126" y1="106" x2="274" y2="106" strokeOpacity="0.4" />
            <line x1="126" y1="194" x2="274" y2="194" strokeOpacity="0.4" />
          </g>
        )}
        {variant === 'market-horizon' && (
          <g>
            <path
              d="M 24 230 L 95 190 L 160 205 L 235 128 L 305 148 L 376 74"
              fill="none"
              stroke={palette.accent}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="235" cy="128" r="5" fill={palette.accent} />
            <circle cx="376" cy="74" r="6" fill={palette.accent} />
          </g>
        )}
        {variant === 'civic-forum' && (
          <g fill="none" stroke={palette.accent} strokeWidth="2">
            <path d="M 96 220 L 304 220" strokeOpacity="0.85" />
            <path d="M 110 112 L 200 68 L 290 112 Z" strokeOpacity="0.85" />
            <line x1="132" y1="112" x2="132" y2="220" strokeOpacity="0.7" />
            <line x1="177" y1="112" x2="177" y2="220" strokeOpacity="0.7" />
            <line x1="223" y1="112" x2="223" y2="220" strokeOpacity="0.7" />
            <line x1="268" y1="112" x2="268" y2="220" strokeOpacity="0.7" />
          </g>
        )}
        {variant === 'court-scales' && (
          <g fill="none" stroke={palette.accent} strokeWidth="2">
            <line x1="200" y1="64" x2="200" y2="230" strokeOpacity="0.85" />
            <line x1="156" y1="230" x2="244" y2="230" strokeOpacity="0.85" />
            <line x1="112" y1="104" x2="288" y2="104" strokeOpacity="0.85" />
            <path d="M 112 104 L 86 164 L 138 164 Z" strokeOpacity="0.7" />
            <path d="M 288 104 L 262 164 L 314 164 Z" strokeOpacity="0.7" />
          </g>
        )}
        {variant === 'diaspora-bridge' && (
          <g fill="none" stroke={palette.accent} strokeWidth="2">
            <path d="M 48 190 Q 200 64 352 190" strokeOpacity="0.85" />
            <path d="M 76 205 Q 200 108 324 205" strokeOpacity="0.5" strokeDasharray="6 6" />
            <circle cx="96" cy="170" r="6" fill={palette.accent} />
            <circle cx="304" cy="170" r="6" fill={palette.accent} />
          </g>
        )}
        {variant === 'sports-arena' && (
          <g fill="none" stroke={palette.accent} strokeWidth="2">
            <rect x="64" y="70" width="272" height="160" rx="80" strokeOpacity="0.75" />
            <rect x="92" y="96" width="216" height="108" rx="54" strokeOpacity="0.45" />
            <line x1="200" y1="70" x2="200" y2="230" strokeOpacity="0.55" />
            <circle cx="200" cy="150" r="24" strokeOpacity="0.75" />
          </g>
        )}
        {variant === 'africa-continent' && (
          <g fill="none" stroke={palette.accent} strokeWidth="2">
            <circle cx="200" cy="150" r="76" strokeOpacity="0.5" strokeDasharray="5 5" />
            <path
              d="M 164 82 L 222 86 L 254 122 L 236 168 L 214 226 L 184 218 L 168 170 L 140 144 Z"
              strokeOpacity="0.85"
              fill={palette.accent}
              fillOpacity="0.12"
            />
            <circle cx="206" cy="176" r="5" fill={palette.accent} />
          </g>
        )}
        {variant === 'literary-folio' && (
          <g fill="none" stroke={palette.accent} strokeWidth="2">
            <path d="M 96 76 Q 150 62 200 84 Q 250 62 304 76 L 304 220 Q 250 206 200 226 Q 150 206 96 220 Z" strokeOpacity="0.8" />
            <line x1="200" y1="84" x2="200" y2="226" strokeOpacity="0.7" />
            <line x1="120" y1="116" x2="176" y2="112" strokeOpacity="0.5" />
            <line x1="120" y1="142" x2="176" y2="138" strokeOpacity="0.5" />
            <line x1="224" y1="112" x2="280" y2="116" strokeOpacity="0.5" />
            <line x1="224" y1="138" x2="280" y2="142" strokeOpacity="0.5" />
          </g>
        )}
        {variant === 'debate-podium' && (
          <g fill="none" stroke={palette.accent} strokeWidth="2">
            <rect x="74" y="88" width="110" height="72" rx="14" strokeOpacity="0.8" />
            <rect x="216" y="132" width="110" height="72" rx="14" strokeOpacity="0.8" />
            <line x1="100" y1="116" x2="158" y2="116" strokeOpacity="0.6" />
            <line x1="100" y1="134" x2="144" y2="134" strokeOpacity="0.45" />
            <line x1="242" y1="160" x2="300" y2="160" strokeOpacity="0.6" />
            <line x1="242" y1="178" x2="286" y2="178" strokeOpacity="0.45" />
          </g>
        )}
      </svg>
      <span className="absolute bottom-2.5 left-3 text-[10px] font-semibold tracking-wider uppercase text-white/75">
        {category}
      </span>
    </div>
  );
}

export const ArticleMedia: React.FC<ArticleMediaProps> = ({
  imageUrl,
  imageAlt,
  title,
  category,
  editorialPlate,
  className = '',
}) => {
  const [hasError, setHasError] = useState(false);

  if (imageUrl && !hasError) {
    return (
      <img
        src={imageUrl}
        alt={imageAlt}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  if (editorialPlate) {
    return (
      <div className={`w-full h-full overflow-hidden ${className}`}>
        <EditorialPlateSvg variant={editorialPlate} category={category} />
      </div>
    );
  }

  return (
    <div
      className={`w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-sky-950 flex flex-col items-center justify-center p-4 text-center ${className}`}
    >
      <Newspaper className="w-6 h-6 text-sky-400 mb-1.5" aria-hidden="true" />
      <span className="text-[11px] font-medium text-slate-200 line-clamp-2">
        {title}
      </span>
    </div>
  );
};
