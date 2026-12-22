// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const PRODUCT_CONSTRAINTS = {
  TITLE_MIN: 1,
  TITLE_MAX: 80,
  DESC_MAX: 500,
  PRICE_MIN: 1,
  PRICE_MAX: 40,
  IMAGE_URL_MAX: 250000,
  IMAGE_URL_PATTERN: /^(https:\/\/[^\s]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
} as const;

export interface StoreProduct {
  id: string;
  title: string;
  description: string;
  price: string;
  imageUrl: string;
  published: boolean;
  authorUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ProductInput {
  title: string;
  description: string;
  price: string;
  imageUrl: string;
  published?: boolean;
}

export function validateProductInput(input: ProductInput): string | null {
  const title = input.title.trim();
  const description = input.description.trim();
  const price = input.price.trim();
  const imageUrl = input.imageUrl.trim();

  if (title.length < PRODUCT_CONSTRAINTS.TITLE_MIN || title.length > PRODUCT_CONSTRAINTS.TITLE_MAX) {
    return `Title must be between ${PRODUCT_CONSTRAINTS.TITLE_MIN} and ${PRODUCT_CONSTRAINTS.TITLE_MAX} characters.`;
  }
  if (description.length > PRODUCT_CONSTRAINTS.DESC_MAX) {
    return `Description must be ${PRODUCT_CONSTRAINTS.DESC_MAX} characters or fewer.`;
  }
  if (price.length < PRODUCT_CONSTRAINTS.PRICE_MIN || price.length > PRODUCT_CONSTRAINTS.PRICE_MAX) {
    return `Price must be between ${PRODUCT_CONSTRAINTS.PRICE_MIN} and ${PRODUCT_CONSTRAINTS.PRICE_MAX} characters.`;
  }
  if (!imageUrl || imageUrl.length > PRODUCT_CONSTRAINTS.IMAGE_URL_MAX) {
    return 'Please upload a product image (or enter a valid HTTPS image URL).';
  }
  if (!PRODUCT_CONSTRAINTS.IMAGE_URL_PATTERN.test(imageUrl)) {
    return 'Image must be an HTTPS URL or a JPEG, PNG, or WebP upload.';
  }
  return null;
}

export const ADMIN_EMAIL = 'prequel.coz@gmail.com';
