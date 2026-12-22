import { type Timestamp } from 'firebase/firestore';

// Validation constants synced verbatim with firebase-blueprint.json & firestore.rules
export const ORDER_CONSTRAINTS = {
  ORDER_CODE_MIN: 4,
  ORDER_CODE_MAX: 20,
  NAME_MIN: 2,
  NAME_MAX: 100,
  PHONE_MIN: 7,
  PHONE_MAX: 24,
  PHONE_PATTERN: /^[0-9+\-\s()]+$/,
  ADDRESS_MIN: 5,
  ADDRESS_MAX: 400,
  NOTE_MAX: 300,
  ITEMS_SUMMARY_MAX: 1500,
  ITEM_COUNT_MIN: 1,
  ITEM_COUNT_MAX: 100,
  TOTAL_MAX: 80,
  UNAVAILABLE_MSG_MAX: 240,
  REFERENCE_IMAGE_MAX: 250000,
  REFERENCE_IMAGE_PATTERN: /^(|https:\/\/[^\s]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/,
  CUSTOM_DETAILS_MIN: 5,
  CUSTOM_DETAILS_MAX: 900,
} as const;

export type OrderStatusValue = 'pending' | 'accepted' | 'declined';
export type OrderTypeValue = 'standard' | 'custom_cake';

export interface CartItem {
  id: string;
  title: string;
  priceLabel: string;
  unitPriceNumber: number | null;
  imageUrl: string | null;
  quantity: number;
}

export interface StoreOrder {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  note: string;
  itemsSummary: string;
  itemCount: number;
  estimatedTotal: string;
  status: OrderStatusValue;
  orderType?: OrderTypeValue;
  referenceImageUrl?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface OrderStatusSnapshot {
  orderCode: string;
  status: OrderStatusValue;
  updatedAtMs: number;
}

export interface StoreSettings {
  isDelivering: boolean;
  unavailableMessage: string;
  updatedAtMs: number;
}

export const DEFAULT_UNAVAILABLE_MESSAGE =
  'We are temporarily not accepting delivery orders right now. Please check back shortly or message us on WhatsApp.';

export function parseNumericPrice(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/([0-9]+(?:\.[0-9]{1,2})?)/);
  if (!match) return null;
  const num = Number.parseFloat(match[1]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function formatOrderTotals(items: CartItem[]): {
  itemsSummary: string;
  itemCount: number;
  estimatedTotal: string;
} {
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const lines = items.map((item) => {
    const unit = item.priceLabel.trim() || 'Price on request';
    return `${item.quantity}x ${item.title} (${unit})`;
  });
  const itemsSummary = lines.join(', ').slice(0, ORDER_CONSTRAINTS.ITEMS_SUMMARY_MAX);

  const hasUnknownPrice = items.some((i) => i.unitPriceNumber === null);
  const numericSum = items.reduce(
    (sum, i) => sum + (i.unitPriceNumber ? i.unitPriceNumber * i.quantity : 0),
    0,
  );

  let estimatedTotal = 'To be confirmed';
  if (numericSum > 0 && !hasUnknownPrice) {
    estimatedTotal = `₹${numericSum.toFixed(numericSum % 1 === 0 ? 0 : 2)}`;
  } else if (numericSum > 0 && hasUnknownPrice) {
    estimatedTotal = `₹${numericSum.toFixed(numericSum % 1 === 0 ? 0 : 2)} + TBC items`;
  }

  return {
    itemsSummary,
    itemCount: Math.min(itemCount, ORDER_CONSTRAINTS.ITEM_COUNT_MAX),
    estimatedTotal: estimatedTotal.slice(0, ORDER_CONSTRAINTS.TOTAL_MAX),
  };
}

export function toTimestampMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return 0;
}

export function validateOrderForm(fields: {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  note: string;
  itemCount: number;
}): string | null {
  const name = fields.customerName.trim();
  const phone = fields.customerPhone.trim();
  const address = fields.deliveryAddress.trim();
  const note = fields.note.trim();

  if (fields.itemCount < ORDER_CONSTRAINTS.ITEM_COUNT_MIN) {
    return 'Please add at least one item to your order.';
  }
  if (fields.itemCount > ORDER_CONSTRAINTS.ITEM_COUNT_MAX) {
    return `Maximum ${ORDER_CONSTRAINTS.ITEM_COUNT_MAX} items per order.`;
  }
  if (name.length < ORDER_CONSTRAINTS.NAME_MIN || name.length > ORDER_CONSTRAINTS.NAME_MAX) {
    return 'Please enter your full name.';
  }
  if (
    phone.length < ORDER_CONSTRAINTS.PHONE_MIN ||
    phone.length > ORDER_CONSTRAINTS.PHONE_MAX ||
    !ORDER_CONSTRAINTS.PHONE_PATTERN.test(phone)
  ) {
    return 'Please enter a valid phone number.';
  }
  if (address.length < ORDER_CONSTRAINTS.ADDRESS_MIN || address.length > ORDER_CONSTRAINTS.ADDRESS_MAX) {
    return 'Please enter your complete delivery address.';
  }
  if (note.length > ORDER_CONSTRAINTS.NOTE_MAX) {
    return `Order note must be ${ORDER_CONSTRAINTS.NOTE_MAX} characters or fewer.`;
  }
  return null;
}

export function validateCustomCakeForm(fields: {
  customizations: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  note: string;
  referenceImageUrl: string;
}): string | null {
  const details = fields.customizations.trim();
  const refImg = fields.referenceImageUrl.trim();

  if (details.length < ORDER_CONSTRAINTS.CUSTOM_DETAILS_MIN) {
    return 'Please describe the cake customisations you would like.';
  }
  if (details.length > ORDER_CONSTRAINTS.CUSTOM_DETAILS_MAX) {
    return `Customisation details must be ${ORDER_CONSTRAINTS.CUSTOM_DETAILS_MAX} characters or fewer.`;
  }
  if (refImg.length > ORDER_CONSTRAINTS.REFERENCE_IMAGE_MAX) {
    return 'Reference cake photo is too large. Please upload a smaller image.';
  }
  if (!ORDER_CONSTRAINTS.REFERENCE_IMAGE_PATTERN.test(refImg)) {
    return 'Reference photo must be a JPEG, PNG, or WebP image.';
  }
  return validateOrderForm({
    customerName: fields.customerName,
    customerPhone: fields.customerPhone,
    deliveryAddress: fields.deliveryAddress,
    note: fields.note,
    itemCount: 1,
  });
}
