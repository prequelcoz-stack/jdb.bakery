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
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  PRODUCT_CONSTRAINTS,
  ProductInput,
  StoreProduct,
  validateProductInput,
} from '../types/product';

const PRODUCTS_COLLECTION = 'products';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  return 0;
}

function makeProductId(): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `prod_${Date.now()}_${random}`;
}

export function subscribePublicProducts(
  onProducts: (items: StoreProduct[]) => void,
  onError?: (message: string) => void,
): () => void {
  const q = query(
    collection(db, PRODUCTS_COLLECTION),
    where('published', '==', true),
    limit(50),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: StoreProduct[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: typeof data.title === 'string' ? data.title : '',
          description: typeof data.description === 'string' ? data.description : '',
          price: typeof data.price === 'string' ? data.price : '',
          imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
          published: Boolean(data.published),
          authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      // Sort newest first on client to avoid requiring a composite index
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onProducts(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped.message : 'Unable to load products.');
      }
    },
  );
}

export async function createStoreProduct(input: ProductInput): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Please sign in with your Google admin account first.');
  }
  const validationError = validateProductInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const productId = makeProductId();
  const path = `${PRODUCTS_COLLECTION}/${productId}`;
  try {
    await setDoc(doc(db, PRODUCTS_COLLECTION, productId), {
      title: input.title.trim(),
      description: input.description.trim(),
      price: input.price.trim(),
      imageUrl: input.imageUrl.trim(),
      published: input.published ?? true,
      authorUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStoreProduct(productId: string, input: ProductInput): Promise<void> {
  if (!PRODUCT_CONSTRAINTS.ID_PATTERN.test(productId)) {
    throw new Error('Invalid product ID.');
  }
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Please sign in with your Google admin account first.');
  }
  const validationError = validateProductInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const path = `${PRODUCTS_COLLECTION}/${productId}`;
  try {
    await updateDoc(doc(db, PRODUCTS_COLLECTION, productId), {
      title: input.title.trim(),
      description: input.description.trim(),
      price: input.price.trim(),
      imageUrl: input.imageUrl.trim(),
      published: input.published ?? true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStoreProduct(productId: string): Promise<void> {
  if (!PRODUCT_CONSTRAINTS.ID_PATTERN.test(productId)) {
    throw new Error('Invalid product ID.');
  }
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Please sign in with your Google admin account first.');
  }
  const path = `${PRODUCTS_COLLECTION}/${productId}`;
  try {
    await deleteDoc(doc(db, PRODUCTS_COLLECTION, productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Compresses an uploaded image file to a lightweight data URL safely under Firestore's document limit.
 */
export function compressProductImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      reject(new Error('Please select a JPEG, PNG, or WebP image file.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Invalid image file.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('The selected file is not a valid image.'));
      img.onload = () => {
        const tryEncode = (maxDim: number, quality: number): string => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return reader.result as string;
          ctx.drawImage(img, 0, 0, width, height);
          return canvas.toDataURL('image/jpeg', quality);
        };

        let output = tryEncode(720, 0.78);
        if (output.length > PRODUCT_CONSTRAINTS.IMAGE_URL_MAX) {
          output = tryEncode(560, 0.65);
        }
        if (output.length > PRODUCT_CONSTRAINTS.IMAGE_URL_MAX) {
          output = tryEncode(440, 0.55);
        }
        if (output.length > PRODUCT_CONSTRAINTS.IMAGE_URL_MAX) {
          reject(new Error('Image is still too large. Please try a smaller photo.'));
          return;
        }
        resolve(output);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
