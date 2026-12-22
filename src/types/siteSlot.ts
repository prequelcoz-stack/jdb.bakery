// Validation constants synced verbatim with firebase-blueprint.json & firestore.rules
export const SITE_SLOT_IDS = ['owner', 'cakes', 'pastries', 'cupcakes'] as const;
export type SiteSlotId = (typeof SITE_SLOT_IDS)[number];

export const SITE_SLOT_CONSTRAINTS = {
  IMAGE_URL_MAX: 250000,
  IMAGE_URL_PATTERN: /^(|https:\/\/[^\s]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/,
  PRICE_MAX: 40,
  DISPLAY_NAME_MAX: 80,
} as const;

export interface SiteSlotRecord {
  slotId: SiteSlotId;
  imageUrl: string;
  price: string;
  displayName?: string;
  updatedAtMs: number;
}

export const SITE_SLOT_META: Record<
  SiteSlotId,
  { label: string; helper: string; showPrice: boolean }
> = {
  owner: {
    label: 'Owner Profile',
    helper: 'Shown in the Meet Our Owner section on the home screen.',
    showPrice: false,
  },
  cakes: {
    label: 'Cakes',
    helper: 'Shown in the Cakes card under Our Menu.',
    showPrice: true,
  },
  pastries: {
    label: 'Pastries',
    helper: 'Shown in the Pastries card under Our Menu.',
    showPrice: true,
  },
  cupcakes: {
    label: 'Cupcakes',
    helper: 'Shown in the Cupcakes card under Our Menu.',
    showPrice: true,
  },
};

export function isSiteSlotId(value: string): value is SiteSlotId {
  return (SITE_SLOT_IDS as readonly string[]).includes(value);
}

export function validateSiteSlotInput(input: {
  slotId: string;
  imageUrl: string;
  price: string;
  displayName?: string;
}): string | null {
  if (!isSiteSlotId(input.slotId)) {
    return 'Invalid homepage photo slot.';
  }
  const imageUrl = input.imageUrl.trim();
  const price = input.price.trim();
  const displayName = (input.displayName ?? '').trim();
  if (imageUrl.length > SITE_SLOT_CONSTRAINTS.IMAGE_URL_MAX) {
    return 'Photo is too large to save. Please try a smaller image.';
  }
  if (!SITE_SLOT_CONSTRAINTS.IMAGE_URL_PATTERN.test(imageUrl)) {
    return 'Photo must be an HTTPS URL or a JPEG, PNG, or WebP upload.';
  }
  if (price.length > SITE_SLOT_CONSTRAINTS.PRICE_MAX) {
    return `Price must be ${SITE_SLOT_CONSTRAINTS.PRICE_MAX} characters or fewer.`;
  }
  if (displayName.length > SITE_SLOT_CONSTRAINTS.DISPLAY_NAME_MAX) {
    return `Owner name must be ${SITE_SLOT_CONSTRAINTS.DISPLAY_NAME_MAX} characters or fewer.`;
  }
  return null;
}
