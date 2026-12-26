import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { triggerOrderBackgroundPush } from '../lib/adminNotifications';
import {
  CartItem,
  DEFAULT_UNAVAILABLE_MESSAGE,
  formatOrderTotals,
  ORDER_CONSTRAINTS,
  OrderStatusSnapshot,
  OrderStatusValue,
  OrderTypeValue,
  StoreOrder,
  StoreSettings,
  toTimestampMs,
  validateCustomCakeForm,
  validateOrderForm,
} from '../types/order';

const ORDERS_COLLECTION = 'orders';
const ORDER_STATUS_COLLECTION = 'orderStatus';
const STORE_SETTINGS_PATH = 'settings/store';

function makeOrderId(): { id: string; code: string } {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const tail = String(Date.now()).slice(-4);
  const code = `JDB-${tail}${rand.slice(0, 2)}`;
  const id = `ord_${Date.now()}_${rand.toLowerCase()}`;
  return { id, code };
}

export async function placeCustomerOrder(input: {
  items: CartItem[];
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  note: string;
}): Promise<{ orderId: string; orderCode: string; itemsSummary: string; estimatedTotal: string }> {
  const totals = formatOrderTotals(input.items);
  const validationErr = validateOrderForm({
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    deliveryAddress: input.deliveryAddress,
    note: input.note,
    itemCount: totals.itemCount,
  });
  if (validationErr) {
    throw new Error(validationErr);
  }

  const { id, code } = makeOrderId();
  const batch = writeBatch(db);
  const orderRef = doc(db, ORDERS_COLLECTION, id);
  const statusRef = doc(db, ORDER_STATUS_COLLECTION, id);

  batch.set(orderRef, {
    orderCode: code,
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone.trim(),
    deliveryAddress: input.deliveryAddress.trim(),
    note: input.note.trim(),
    itemsSummary: totals.itemsSummary,
    itemCount: totals.itemCount,
    estimatedTotal: totals.estimatedTotal,
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(statusRef, {
    orderCode: code,
    status: 'pending',
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    void triggerOrderBackgroundPush({
      orderCode: code,
      orderType: 'standard',
      itemCount: totals.itemCount,
      estimatedTotal: totals.estimatedTotal,
    });
    return {
      orderId: id,
      orderCode: code,
      itemsSummary: totals.itemsSummary,
      estimatedTotal: totals.estimatedTotal,
    };
  } catch (error) {
    // Check if failure was due to delivery being paused
    try {
      const settingsSnap = await getDoc(doc(db, 'settings', 'store'));
      if (settingsSnap.exists() && settingsSnap.data()?.isDelivering === false) {
        const msg =
          typeof settingsSnap.data()?.unavailableMessage === 'string' &&
          settingsSnap.data().unavailableMessage.trim()
            ? settingsSnap.data().unavailableMessage.trim()
            : DEFAULT_UNAVAILABLE_MESSAGE;
        throw new Error(msg);
      }
    } catch (inner) {
      if (inner instanceof Error && !inner.message.includes('permissions')) {
        throw inner;
      }
    }
    handleFirestoreError(error, OperationType.WRITE, `${ORDERS_COLLECTION}/${id}`);
  }
}

function encodeCanvasJpeg(img: HTMLImageElement, maxDim: number, quality: number): string {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not process the selected photo in this browser.');
  }
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Compresses a customer-uploaded cake reference photo so it fits safely under
 * Firestore's field validation limit (250k chars).
 */
export function compressReferenceImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      reject(new Error('Please choose a JPEG, PNG, or WebP image file.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected photo.'));
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Invalid image file.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        try {
          let output = encodeCanvasJpeg(img, 760, 0.78);
          if (output.length > ORDER_CONSTRAINTS.REFERENCE_IMAGE_MAX) {
            output = encodeCanvasJpeg(img, 600, 0.68);
          }
          if (output.length > ORDER_CONSTRAINTS.REFERENCE_IMAGE_MAX) {
            output = encodeCanvasJpeg(img, 460, 0.56);
          }
          if (output.length > ORDER_CONSTRAINTS.REFERENCE_IMAGE_MAX) {
            reject(new Error('Photo is still too large. Please try a smaller image.'));
            return;
          }
          resolve(output);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Could not optimize image.'));
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export async function placeCustomCakeOrder(input: {
  customizations: string;
  weight?: string;
  flavour?: string;
  neededDate?: string;
  cakeMessage?: string;
  referenceImageUrl: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
}): Promise<{ orderId: string; orderCode: string; itemsSummary: string; estimatedTotal: string }> {
  const noteParts: string[] = [];
  if (input.neededDate?.trim()) noteParts.push(`Date: ${input.neededDate.trim()}`);
  if (input.cakeMessage?.trim()) noteParts.push(`Message: "${input.cakeMessage.trim()}"`);
  const note = noteParts.join(' · ').slice(0, ORDER_CONSTRAINTS.NOTE_MAX);

  const validationErr = validateCustomCakeForm({
    customizations: input.customizations,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    deliveryAddress: input.deliveryAddress,
    note,
    referenceImageUrl: input.referenceImageUrl,
  });
  if (validationErr) {
    throw new Error(validationErr);
  }

  const summaryParts = ['Custom Cake Request'];
  if (input.weight?.trim()) summaryParts.push(`Weight: ${input.weight.trim()}`);
  if (input.flavour?.trim()) summaryParts.push(`Flavour: ${input.flavour.trim()}`);
  summaryParts.push(`Details: ${input.customizations.trim()}`);
  const itemsSummary = summaryParts.join(' | ').slice(0, ORDER_CONSTRAINTS.ITEMS_SUMMARY_MAX);

  const { id, code } = makeOrderId();
  const batch = writeBatch(db);
  const orderRef = doc(db, ORDERS_COLLECTION, id);
  const statusRef = doc(db, ORDER_STATUS_COLLECTION, id);
  const estimatedTotal = 'Quote after review';

  batch.set(orderRef, {
    orderCode: code,
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone.trim(),
    deliveryAddress: input.deliveryAddress.trim(),
    note,
    itemsSummary,
    itemCount: 1,
    estimatedTotal,
    status: 'pending',
    orderType: 'custom_cake',
    referenceImageUrl: input.referenceImageUrl.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(statusRef, {
    orderCode: code,
    status: 'pending',
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    void triggerOrderBackgroundPush({
      orderCode: code,
      orderType: 'custom_cake',
      itemCount: 1,
      estimatedTotal,
    });
    return {
      orderId: id,
      orderCode: code,
      itemsSummary,
      estimatedTotal,
    };
  } catch (error) {
    try {
      const settingsSnap = await getDoc(doc(db, 'settings', 'store'));
      if (settingsSnap.exists() && settingsSnap.data()?.isDelivering === false) {
        const msg =
          typeof settingsSnap.data()?.unavailableMessage === 'string' &&
          settingsSnap.data().unavailableMessage.trim()
            ? settingsSnap.data().unavailableMessage.trim()
            : DEFAULT_UNAVAILABLE_MESSAGE;
        throw new Error(msg);
      }
    } catch (inner) {
      if (inner instanceof Error && !inner.message.includes('permissions')) {
        throw inner;
      }
    }
    handleFirestoreError(error, OperationType.WRITE, `${ORDERS_COLLECTION}/${id}`);
  }
}

export function subscribeOrderStatus(
  orderId: string,
  onStatus: (snapshot: OrderStatusSnapshot | null) => void,
  onError?: (msg: string) => void,
): () => void {
  const path = `${ORDER_STATUS_COLLECTION}/${orderId}`;
  return onSnapshot(
    doc(db, ORDER_STATUS_COLLECTION, orderId),
    (snap) => {
      if (!snap.exists()) {
        onStatus(null);
        return;
      }
      const data = snap.data();
      const rawStatus = data.status;
      const status: OrderStatusValue =
        rawStatus === 'accepted' || rawStatus === 'declined' ? rawStatus : 'pending';
      onStatus({
        orderCode: typeof data.orderCode === 'string' ? data.orderCode : '',
        status,
        updatedAtMs: toTimestampMs(data.updatedAt),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped.message : 'Unable to track order status.');
      }
    },
  );
}

export function subscribeAdminOrders(
  onOrders: (orders: StoreOrder[]) => void,
  onError?: (msg: string) => void,
): () => void {
  const q = query(collection(db, ORDERS_COLLECTION), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const orders: StoreOrder[] = snapshot.docs.map((d) => {
        const data = d.data();
        const rawStatus = data.status;
        const status: OrderStatusValue =
          rawStatus === 'accepted' || rawStatus === 'declined' ? rawStatus : 'pending';
        const orderType: OrderTypeValue =
          data.orderType === 'custom_cake' ? 'custom_cake' : 'standard';
        return {
          id: d.id,
          orderCode: typeof data.orderCode === 'string' ? data.orderCode : d.id,
          customerName: typeof data.customerName === 'string' ? data.customerName : '',
          customerPhone: typeof data.customerPhone === 'string' ? data.customerPhone : '',
          deliveryAddress: typeof data.deliveryAddress === 'string' ? data.deliveryAddress : '',
          note: typeof data.note === 'string' ? data.note : '',
          itemsSummary: typeof data.itemsSummary === 'string' ? data.itemsSummary : '',
          itemCount: typeof data.itemCount === 'number' ? data.itemCount : 0,
          estimatedTotal: typeof data.estimatedTotal === 'string' ? data.estimatedTotal : '',
          status,
          orderType,
          referenceImageUrl:
            typeof data.referenceImageUrl === 'string' ? data.referenceImageUrl : undefined,
          createdAtMs: toTimestampMs(data.createdAt),
          updatedAtMs: toTimestampMs(data.updatedAt),
        };
      });
      orders.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onOrders(orders);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, ORDERS_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped.message : 'Unable to load orders.');
      }
    },
  );
}

export async function updateOrderStatus(
  orderId: string,
  nextStatus: 'accepted' | 'declined',
): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Please sign in with your Google admin account first.');
  }
  const batch = writeBatch(db);
  const orderRef = doc(db, ORDERS_COLLECTION, orderId);
  const statusRef = doc(db, ORDER_STATUS_COLLECTION, orderId);

  batch.update(orderRef, {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });
  batch.update(statusRef, {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${ORDERS_COLLECTION}/${orderId}`);
  }
}

export async function deleteOrderRecord(orderId: string): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Please sign in with your Google admin account first.');
  }
  try {
    await deleteDoc(doc(db, ORDERS_COLLECTION, orderId));
    await deleteDoc(doc(db, ORDER_STATUS_COLLECTION, orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${ORDERS_COLLECTION}/${orderId}`);
  }
}

export function subscribeStoreSettings(
  onSettings: (settings: StoreSettings) => void,
  onError?: (msg: string) => void,
): () => void {
  return onSnapshot(
    doc(db, 'settings', 'store'),
    (snap) => {
      if (!snap.exists()) {
        onSettings({
          isDelivering: true,
          unavailableMessage: DEFAULT_UNAVAILABLE_MESSAGE,
          updatedAtMs: 0,
        });
        return;
      }
      const data = snap.data();
      onSettings({
        isDelivering: typeof data.isDelivering === 'boolean' ? data.isDelivering : true,
        unavailableMessage:
          typeof data.unavailableMessage === 'string' && data.unavailableMessage.trim()
            ? data.unavailableMessage
            : DEFAULT_UNAVAILABLE_MESSAGE,
        updatedAtMs: toTimestampMs(data.updatedAt),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, STORE_SETTINGS_PATH);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped.message : 'Unable to load delivery status.');
      }
    },
  );
}

export async function saveStoreSettings(input: {
  isDelivering: boolean;
  unavailableMessage: string;
}): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Please sign in with your Google admin account first.');
  }
  const msg = input.unavailableMessage.trim().slice(0, ORDER_CONSTRAINTS.UNAVAILABLE_MSG_MAX);
  try {
    await setDoc(doc(db, 'settings', 'store'), {
      isDelivering: Boolean(input.isDelivering),
      unavailableMessage: msg,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, STORE_SETTINGS_PATH);
  }
}
