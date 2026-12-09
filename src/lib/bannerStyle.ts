import { BannerFitMode, BannerPosition, LoginAppearanceConfig } from '../types/koperasi';

const OPACITY_CLASS_MAP: Record<number, string> = {
  0: 'opacity-0',
  5: 'opacity-5',
  10: 'opacity-10',
  15: 'opacity-15',
  20: 'opacity-20',
  25: 'opacity-25',
  30: 'opacity-30',
  35: 'opacity-35',
  40: 'opacity-40',
  45: 'opacity-45',
  50: 'opacity-50',
  55: 'opacity-55',
  60: 'opacity-60',
  65: 'opacity-65',
  70: 'opacity-70',
  75: 'opacity-75',
  80: 'opacity-80',
  85: 'opacity-85',
  90: 'opacity-90',
  95: 'opacity-95',
  100: 'opacity-100',
};

const FIT_CLASS_MAP: Record<BannerFitMode, string> = {
  cover: 'object-cover',
  contain: 'object-contain',
  fill: 'object-fill',
};

const SCALE_CLASS_MAP: Record<number, string> = {
  50: 'scale-[0.5]',
  60: 'scale-[0.6]',
  70: 'scale-[0.7]',
  80: 'scale-[0.8]',
  90: 'scale-[0.9]',
  100: 'scale-100',
  110: 'scale-[1.1]',
  120: 'scale-[1.2]',
  130: 'scale-[1.3]',
  140: 'scale-[1.4]',
  150: 'scale-[1.5]',
  160: 'scale-[1.6]',
  170: 'scale-[1.7]',
  180: 'scale-[1.8]',
  190: 'scale-[1.9]',
  200: 'scale-[2]',
};

const POSITION_CLASS_MAP: Record<BannerPosition, string> = {
  'top-left': 'object-left-top origin-top-left',
  top: 'object-top origin-top',
  'top-right': 'object-right-top origin-top-right',
  left: 'object-left origin-left',
  center: 'object-center origin-center',
  right: 'object-right origin-right',
  'bottom-left': 'object-left-bottom origin-bottom-left',
  bottom: 'object-bottom origin-bottom',
  'bottom-right': 'object-right-bottom origin-bottom-right',
};

export function normalizeBannerOpacity(value?: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 100;
  const clamped = Math.min(100, Math.max(0, value));
  return Math.round(clamped / 5) * 5;
}

export function normalizeBannerScale(value?: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 100;
  const clamped = Math.min(200, Math.max(50, value));
  return Math.round(clamped / 10) * 10;
}

export function getBannerImageClasses(
  appearance: Pick<
    LoginAppearanceConfig,
    'bannerOpacity' | 'bannerFit' | 'bannerScale' | 'bannerPosition'
  >
): string {
  const opacityStep = normalizeBannerOpacity(appearance.bannerOpacity);
  const scaleStep = normalizeBannerScale(appearance.bannerScale);
  const fitClass = FIT_CLASS_MAP[appearance.bannerFit] || FIT_CLASS_MAP.cover;
  const posClass = POSITION_CLASS_MAP[appearance.bannerPosition] || POSITION_CLASS_MAP.center;
  const opacityClass = OPACITY_CLASS_MAP[opacityStep] || 'opacity-100';
  const scaleClass = SCALE_CLASS_MAP[scaleStep] || 'scale-100';

  return `${fitClass} ${posClass} ${opacityClass} ${scaleClass}`;
}
