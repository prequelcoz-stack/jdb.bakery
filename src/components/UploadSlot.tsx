import { useEffect, useState } from 'react';
import {
  Apple,
  CakeSlice,
  Camera,
  Coffee,
  Cookie,
  CupSoda,
  Pizza,
  Sandwich,
  Soup,
  UserRound,
  Utensils,
  Wheat,
} from 'lucide-react';
import { useCustomization } from '../context/CustomizationContext';

type IconKind =
  | 'owner'
  | 'cake'
  | 'cookie'
  | 'bread'
  | 'pizza'
  | 'sandwich'
  | 'utensils'
  | 'apple'
  | 'soup'
  | 'coffee'
  | 'cup'
  | 'gallery';

interface UploadSlotProps {
  slotId: string;
  label: string;
  folderPath: string;
  fallbackImage?: string;
  objectPosition?: string;
  aspectClass?: string;
  roundedClass?: string;
  iconKind?: IconKind;
  subtitle?: string;
  onImageClick?: (imageSrc: string) => void;
}

function getSlotIcon(kind: IconKind, className: string) {
  switch (kind) {
    case 'owner':
      return <UserRound className={className} strokeWidth={1.25} />;
    case 'cake':
      return <CakeSlice className={className} strokeWidth={1.35} />;
    case 'cookie':
      return <Cookie className={className} strokeWidth={1.35} />;
    case 'bread':
      return <Wheat className={className} strokeWidth={1.35} />;
    case 'pizza':
      return <Pizza className={className} strokeWidth={1.35} />;
    case 'sandwich':
      return <Sandwich className={className} strokeWidth={1.35} />;
    case 'utensils':
      return <Utensils className={className} strokeWidth={1.35} />;
    case 'apple':
      return <Apple className={className} strokeWidth={1.35} />;
    case 'soup':
      return <Soup className={className} strokeWidth={1.35} />;
    case 'coffee':
      return <Coffee className={className} strokeWidth={1.35} />;
    case 'cup':
      return <CupSoda className={className} strokeWidth={1.35} />;
    default:
      return <Camera className={className} strokeWidth={1.35} />;
  }
}

export function UploadSlot({
  slotId,
  label,
  folderPath: _folderPath,
  fallbackImage,
  objectPosition = 'center center',
  aspectClass = 'aspect-[4/3]',
  roundedClass = 'rounded-xl',
  iconKind = 'gallery',
  subtitle,
  onImageClick,
}: UploadSlotProps) {
  const { getImage } = useCustomization();
  const [imgFailed, setImgFailed] = useState(false);

  const customImage = getImage(slotId);
  const candidateSrc = customImage || fallbackImage || null;
  const activeSrc = !imgFailed ? candidateSrc : null;

  useEffect(() => {
    setImgFailed(false);
  }, [candidateSrc]);

  return (
    <div
      className={`group relative overflow-hidden ${aspectClass} ${roundedClass} bg-[#F3EADF] transition-transform duration-300`}
      onClick={() => {
        if (activeSrc && onImageClick) {
          onImageClick(activeSrc);
        }
      }}
    >
      {activeSrc ? (
        <>
          <img
            src={activeSrc}
            alt={label}
            decoding="async"
            referrerPolicy="no-referrer"
            style={{ objectPosition }}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
          />
          {onImageClick && (
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2C1A12]/45 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
          )}
        </>
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center px-5 py-6 text-center"
          style={{
            backgroundImage:
              'radial-gradient(circle at 30% 20%, rgba(226, 173, 59, 0.16), transparent 55%), radial-gradient(circle at 80% 85%, rgba(67, 41, 29, 0.08), transparent 50%)',
          }}
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#D8C5AA] bg-[#FAF6F0]/90 text-[#8B6239] transition-transform duration-300 group-hover:scale-105">
            {getSlotIcon(iconKind, iconKind === 'owner' ? 'w-7 h-7' : 'w-6 h-6')}
          </div>
          <p className="mt-3 font-display text-base font-medium text-[#2C1A12]">{label}</p>
          {subtitle && (
            <p className="mt-1 max-w-[220px] text-xs leading-relaxed text-[#6B4E3D]">{subtitle}</p>
          )}
        </div>
      )}
    </div>
  );
}
