import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  isSiteSlotId,
  SITE_SLOT_CONSTRAINTS,
  SITE_SLOT_IDS,
  type SiteSlotId,
  type SiteSlotRecord,
  validateSiteSlotInput,
} from '../types/siteSlot';

const SITE_SLOTS_COLLECTION = 'siteSlots';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  return 0;
}

export function subscribePublicSiteSlots(
  onSlots: (slots: Partial<Record<SiteSlotId, SiteSlotRecord>>) => void,
  onError?: (message: string) => void,
): () => void {
  const q = query(
    collection(db, SITE_SLOTS_COLLECTION),
    where('slotId', 'in', [...SITE_SLOT_IDS]),
    limit(10),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const next: Partial<Record<SiteSlotId, SiteSlotRecord>> = {};
      snapshot.docs.forEach((d) => {
        const data = d.data();
        const rawSlot = typeof data.slotId === 'string' ? data.slotId : d.id;
        if (!isSiteSlotId(rawSlot)) return;
        next[rawSlot] = {
          slotId: rawSlot,
          imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
          price: typeof data.price === 'string' ? data.price : '',
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      onSlots(next);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SITE_SLOTS_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped.message : 'Unable to load homepage photos.');
      }
    },
  );
}

export async function saveSiteSlot(input: {
  slotId: SiteSlotId;
  imageUrl: string;
  price: string;
}): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Please sign in with your Google admin account first.');
  }
  const cleanImageUrl = input.imageUrl.trim();
  const cleanPrice = input.price.trim();
  const validationError = validateSiteSlotInput({
    slotId: input.slotId,
    imageUrl: cleanImageUrl,
    price: cleanPrice,
  });
  if (validationError) {
    throw new Error(validationError);
  }

  const path = `${SITE_SLOTS_COLLECTION}/${input.slotId}`;
  try {
    await setDoc(doc(db, SITE_SLOTS_COLLECTION, input.slotId), {
      slotId: input.slotId,
      imageUrl: cleanImageUrl,
      price: cleanPrice,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSiteSlot(slotId: SiteSlotId): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Please sign in with your Google admin account first.');
  }
  const path = `${SITE_SLOTS_COLLECTION}/${slotId}`;
  try {
    await deleteDoc(doc(db, SITE_SLOTS_COLLECTION, slotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function encodeImageElementToJpeg(img: HTMLImageElement, maxDim: number, quality: number): string {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not process image in this browser.');
  }
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Compresses an existing image data URL (e.g. from localStorage) to fit safely
 * inside Firestore's validation limit.
 */
export function compressDataUrlForFirestore(rawDataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const trimmed = rawDataUrl.trim();
    if (trimmed.startsWith('https://') && trimmed.length <= SITE_SLOT_CONSTRAINTS.IMAGE_URL_MAX) {
      resolve(trimmed);
      return;
    }
    const img = new Image();
    img.onerror = () => reject(new Error('Could not read saved browser photo.'));
    img.onload = () => {
      try {
        let output = encodeImageElementToJpeg(img, 760, 0.78);
        if (output.length > SITE_SLOT_CONSTRAINTS.IMAGE_URL_MAX) {
          output = encodeImageElementToJpeg(img, 600, 0.68);
        }
        if (output.length > SITE_SLOT_CONSTRAINTS.IMAGE_URL_MAX) {
          output = encodeImageElementToJpeg(img, 460, 0.56);
        }
        if (output.length > SITE_SLOT_CONSTRAINTS.IMAGE_URL_MAX) {
          reject(new Error('Photo is still too large. Please upload a smaller image.'));
          return;
        }
        resolve(output);
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Could not compress image.'));
      }
    };
    img.src = trimmed;
  });
}

export function compressSiteSlotFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      reject(new Error('Please select a JPEG, PNG, or WebP image file.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = async () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Invalid image file.'));
        return;
      }
      try {
        const compressed = await compressDataUrlForFirestore(reader.result);
        resolve(compressed);
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Could not optimize image.'));
      }
    };
    reader.readAsDataURL(file);
  });
}
