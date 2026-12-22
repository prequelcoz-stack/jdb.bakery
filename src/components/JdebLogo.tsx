import { useCustomization } from '../context/CustomizationContext';
import { BRAND_CONFIG } from '../data/bakeryData';

interface JdebLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-20 h-20',
} as const;

export function JdebLogo({ variant = 'dark', size = 'sm', className = '' }: JdebLogoProps) {
  const { getImage } = useCustomization();
  const customLogo = getImage('logo');

  if (customLogo) {
    return (
      <img
        src={customLogo}
        alt={`${BRAND_CONFIG.name} logo`}
        referrerPolicy="no-referrer"
        className={`${SIZE_MAP[size]} object-contain rounded-full shrink-0 ${className}`}
      />
    );
  }

  const ringColor = variant === 'light' ? '#E2AD3B' : '#C89020';
  const fillColor = variant === 'light' ? '#FAF6F0' : '#2C1A12';
  const bgCircle = variant === 'light' ? 'rgba(250, 246, 240, 0.08)' : '#F1E8DA';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={`${BRAND_CONFIG.name} emblem`}
      className={`${SIZE_MAP[size]} shrink-0 ${className}`}
    >
      <circle cx="32" cy="32" r="30" fill={bgCircle} stroke={ringColor} strokeWidth="2" />
      <circle cx="32" cy="32" r="24.5" stroke={ringColor} strokeWidth="0.9" strokeOpacity="0.6" />
      {/* Subtle wheat sprig crest */}
      <path
        d="M22 18c2.2 1 3.8 2.8 4.4 5M42 18c-2.2 1-3.8 2.8-4.4 5M32 13v6"
        stroke={ringColor}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <text
        x="32"
        y="38.5"
        textAnchor="middle"
        fill={fillColor}
        style={{ fontFamily: '"Playfair Display", Georgia, serif', fontSize: '20px', fontWeight: 700, letterSpacing: '0.06em' }}
      >
        JDB
      </text>
      <path
        d="M21 44.5c3.2 2.2 7 3.3 11 3.3s7.8-1.1 11-3.3"
        stroke={ringColor}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
