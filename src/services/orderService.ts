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
import {
  CartItem,
  DEFAULT_UNAVAILABLE_MESSAGE,
  formatOrderTotals,
  ORDER_CONSTRAINTS,
  OrderStatusSnapshot,
  OrderStatusValue,
  StoreOrder,
  StoreSettings,
  toTimestampMs,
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
